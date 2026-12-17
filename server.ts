import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import {
  acceptReportAtomic,
  addBundle,
  addReport,
  claimBundleAtomic,
  deleteNeed,
  evaluateCedarPolicy,
  exportS3Manifest,
  getSnapshot,
  markAllNotificationsRead,
  markDelivered,
  markPickedUp,
  predictSageMakerColdRisk,
  releaseClaim,
  resetDatabase,
  runExpiryTick,
  runStrandsDonationParse,
  runStrandsReportTriage,
  searchPlacesOpenSearch,
  updateBeds,
  updateReportStatus,
  upsertNeed,
  verifyPlace,
  verifySpotWithAws,
} from "./backend/awsEngine.ts";
import { Role } from "./src/types/index.ts";

dotenv.config();

const PORT = 3000;

function parseRole(req: express.Request): Role {
  const header = (req.headers["x-demo-role"] as string) || "visitor";
  const valid: Role[] = ["visitor", "donor", "volunteer", "ngo", "admin"];
  return valid.includes(header as Role) ? (header as Role) : "visitor";
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "24mb" }));

  // Health & AWS Stack Metadata
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      region: process.env.AWS_REGION || "ap-south-1",
      services: [
        "API Gateway + Express/Lambda Router",
        "DynamoDB Optimistic Locking (ConditionExpression)",
        "Amazon Cognito Role Groups",
        "Cedar Policy RBAC Evaluator",
        "Strands Agent Triage & Parser",
        "SageMaker AI Cold-Risk Predictor",
        "OpenSearch Geo-Place Index",
        "EventBridge TTL Claim Sweeper",
        "S3 Manifest Archiver",
      ],
    });
  });

  // Full state snapshot (respects Cedar privacy policy for Spot & Pin)
  app.get("/api/state", (req, res) => {
    const role = parseRole(req);
    runExpiryTick(0);
    res.json(getSnapshot(role));
  });

  // Atomic Bundle Claim (DynamoDB ConditionExpression simulation / LocalStack)
  app.post("/api/bundles/:id/claim", async (req, res) => {
    const role = parseRole(req);
    const { volunteerId } = req.body as { volunteerId?: string };
    if (!volunteerId) {
      res.status(400).json({ ok: false, reason: "Missing volunteerId" });
      return;
    }
    const result = await claimBundleAtomic(req.params.id, volunteerId, role);
    const status = result.ok ? 200 : result.trace?.statusCode || 409;
    res.status(status).json(result);
  });

  app.post("/api/bundles/:id/release", (req, res) => {
    const updated = releaseClaim(req.params.id);
    if (!updated) {
      res.status(404).json({ ok: false, reason: "Bundle not found" });
      return;
    }
    res.json({ ok: true, bundle: updated });
  });

  app.post("/api/bundles/:id/pickup", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "UpdateClaimStatus", `Bundle::"${req.params.id}"`);
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const updated = markPickedUp(req.params.id);
    if (!updated) {
      res.status(404).json({ ok: false, reason: "Bundle not found" });
      return;
    }
    res.json({ ok: true, bundle: updated });
  });

  app.post("/api/bundles/:id/deliver", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "UpdateClaimStatus", `Bundle::"${req.params.id}"`);
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const { targetNeedId } = req.body as { targetNeedId?: string };
    const result = markDelivered(req.params.id, targetNeedId);
    if (!result.bundle) {
      res.status(404).json({ ok: false, reason: "Bundle not found" });
      return;
    }
    res.json({ ok: true, ...result });
  });

  app.post("/api/bundles", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "CreateDonation", "Bundle::new");
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const bundle = addBundle(req.body);
    res.status(201).json({ ok: true, bundle });
  });

  // EventBridge TTL Expiry Sweeper (plus demo fast-forward)
  app.post("/api/bundles/expire-tick", (req, res) => {
    const { fastForwardHours = 0 } = (req.body || {}) as {
      fastForwardHours?: number;
    };
    const expiredIds = runExpiryTick(fastForwardHours);
    res.json({ ok: true, expiredIds });
  });

  // Needs CRUD
  app.post("/api/needs", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "UpsertNeed", "Need::upsert");
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const need = upsertNeed(req.body);
    res.json({ ok: true, need });
  });

  app.delete("/api/needs/:id", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "UpsertNeed", `Need::"${req.params.id}"`);
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const deleted = deleteNeed(req.params.id);
    res.json({ ok: deleted });
  });

  // Shelter beds & Admin verification
  app.patch("/api/places/:id/beds", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "UpdateBeds", `Place::"${req.params.id}"`);
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const { bedsAvailable } = req.body as { bedsAvailable: number };
    const place = updateBeds(req.params.id, Number(bedsAvailable));
    if (!place) {
      res.status(404).json({ ok: false, reason: "Place not found" });
      return;
    }
    res.json({ ok: true, place });
  });

  app.post("/api/places/:id/verify", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "VerifyPlace", `Place::"${req.params.id}"`);
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const { approve } = req.body as { approve: boolean };
    const place = verifyPlace(req.params.id, Boolean(approve));
    res.json({ ok: true, place });
  });

  // Spot & Pin Reports (AWS Bedrock Nova Lite + Strands Local Agent)
  app.post("/api/reports/verify-ai", async (req, res) => {
    try {
      const result = await verifySpotWithAws(req.body);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "AWS verification failed.";
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/reports", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "CreateSpotReport", "Report::new");
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const report = addReport(req.body);
    res.status(201).json({ ok: true, report });
  });

  app.post("/api/reports/:id/accept", async (req, res) => {
    const role = parseRole(req);
    const { responderId } = req.body as { responderId: string };
    const result = await acceptReportAtomic(req.params.id, responderId, role);
    res.status(result.ok ? 200 : 409).json(result);
  });

  app.patch("/api/reports/:id/status", (req, res) => {
    const role = parseRole(req);
    const cedar = evaluateCedarPolicy(role, "ResolveReport", `Report::"${req.params.id}"`);
    if (cedar.decision === "DENY") {
      res.status(403).json({ ok: false, reason: cedar.reason });
      return;
    }
    const { status, resolutionNote } = req.body as {
      status: "open" | "accepted" | "help_on_the_way" | "resolved";
      resolutionNote?: string;
    };
    const report = updateReportStatus(req.params.id, status, resolutionNote);
    if (!report) {
      res.status(404).json({ ok: false, reason: "Report not found" });
      return;
    }
    res.json({ ok: true, report });
  });

  app.post("/api/notifications/read-all", (_req, res) => {
    res.json({ ok: true, notifications: markAllNotificationsRead() });
  });

  // Strands Agents & SageMaker & OpenSearch & Cedar & S3 endpoints
  app.post("/api/agent/parse-donation", (req, res) => {
    const { text = "" } = req.body as { text?: string };
    res.json(runStrandsDonationParse(text));
  });

  app.get("/api/agent/triage/:reportId", (req, res) => {
    const result = runStrandsReportTriage(req.params.reportId);
    if (!result) {
      res.status(404).json({ ok: false, reason: "Report not found" });
      return;
    }
    res.json(result);
  });

  app.post("/api/sagemaker/cold-risk", (req, res) => {
    const { area = "Ahmedabad", minTempC = 8, fog = true } = req.body as {
      area?: string;
      minTempC?: number;
      fog?: boolean;
    };
    res.json(predictSageMakerColdRisk(area, Number(minTempC), Boolean(fog)));
  });

  app.get("/api/opensearch/places", (req, res) => {
    const q = (req.query.q as string) || "";
    const lat = req.query.lat ? Number(req.query.lat) : undefined;
    const lng = req.query.lng ? Number(req.query.lng) : undefined;
    res.json({ results: searchPlacesOpenSearch(q, lat, lng) });
  });

  app.post("/api/cedar/authorize", (req, res) => {
    const { role, action, resource = "Resource::*" } = req.body as {
      role: Role;
      action: string;
      resource?: string;
    };
    res.json(evaluateCedarPolicy(role, action, resource));
  });

  app.get("/api/s3/export-manifest", (_req, res) => {
    res.json(exportS3Manifest());
  });

  app.post("/api/reset", (req, res) => {
    const role = parseRole(req);
    resetDatabase();
    res.json({ ok: true, state: getSnapshot(role) });
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Blanket & Clothing Connect running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
