import {
  AcceptReportResult,
  AiSpotVerificationResult,
  AppNotification,
  Bundle,
  CedarCheckResult,
  ClaimExecutionTrace,
  ClaimResult,
  ColdAlert,
  Need,
  Place,
  Report,
  ReportStatus,
  Role,
  SageMakerColdRisk,
  StockItem,
  StrandsTriageOutput,
} from "../types/index.ts";

export interface BackendStateSnapshot {
  places: Place[];
  stock: StockItem[];
  needs: Need[];
  bundles: Bundle[];
  reports: Report[];
  alerts: ColdAlert[];
  notifications: AppNotification[];
  traces: ClaimExecutionTrace[];
  awsMode: string;
}

async function apiFetch<T>(
  url: string,
  role: Role,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Demo-Role": role,
      ...(options?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok && res.status !== 409 && res.status !== 403) {
    throw new Error(data?.reason || `Request failed (${res.status})`);
  }
  return data as T;
}

export const reliefApi = {
  fetchState: (role: Role) =>
    apiFetch<BackendStateSnapshot>("/api/state", role),

  claimBundle: (bundleId: string, volunteerId: string, role: Role) =>
    apiFetch<ClaimResult>(`/api/bundles/${bundleId}/claim`, role, {
      method: "POST",
      body: JSON.stringify({ volunteerId }),
    }),

  releaseClaim: (bundleId: string, role: Role) =>
    apiFetch<{ ok: boolean; bundle: Bundle }>(`/api/bundles/${bundleId}/release`, role, {
      method: "POST",
    }),

  markPickedUp: (bundleId: string, role: Role) =>
    apiFetch<{ ok: boolean; bundle: Bundle; reason?: string }>(
      `/api/bundles/${bundleId}/pickup`,
      role,
      { method: "POST" }
    ),

  markDelivered: (bundleId: string, targetNeedId: string, role: Role) =>
    apiFetch<{ ok: boolean; bundle: Bundle; updatedNeed?: Need; reason?: string }>(
      `/api/bundles/${bundleId}/deliver`,
      role,
      {
        method: "POST",
        body: JSON.stringify({ targetNeedId }),
      }
    ),

  addBundle: (
    bundle: Omit<Bundle, "id" | "version" | "status">,
    role: Role
  ) =>
    apiFetch<{ ok: boolean; bundle: Bundle; reason?: string }>("/api/bundles", role, {
      method: "POST",
      body: JSON.stringify(bundle),
    }),

  expireTick: (role: Role, fastForwardHours = 0) =>
    apiFetch<{ ok: boolean; expiredIds: string[] }>("/api/bundles/expire-tick", role, {
      method: "POST",
      body: JSON.stringify({ fastForwardHours }),
    }),

  upsertNeed: (need: Need, role: Role) =>
    apiFetch<{ ok: boolean; need: Need; reason?: string }>("/api/needs", role, {
      method: "POST",
      body: JSON.stringify(need),
    }),

  deleteNeed: (needId: string, role: Role) =>
    apiFetch<{ ok: boolean }>(`/api/needs/${needId}`, role, {
      method: "DELETE",
    }),

  updateBeds: (placeId: string, bedsAvailable: number, role: Role) =>
    apiFetch<{ ok: boolean; place: Place; reason?: string }>(
      `/api/places/${placeId}/beds`,
      role,
      {
        method: "PATCH",
        body: JSON.stringify({ bedsAvailable }),
      }
    ),

  verifyPlace: (placeId: string, approve: boolean, role: Role) =>
    apiFetch<{ ok: boolean; place: Place | null; reason?: string }>(
      `/api/places/${placeId}/verify`,
      role,
      {
        method: "POST",
        body: JSON.stringify({ approve }),
      }
    ),

  verifyReportWithAi: async (
    payload: {
      lat: number;
      lng: number;
      approxArea?: string;
      note?: string;
      peopleCount: number;
      needs: string[];
      images?: Array<{
        imageBase64: string;
        mimeType: string;
        width?: number;
        height?: number;
        exifCoords?: { lat: number; lng: number };
      }>;
      exifCoords?: { lat: number; lng: number };
      imageBase64?: string;
      mimeType?: string;
    },
    role: Role
  ): Promise<AiSpotVerificationResult> => {
    const res = await fetch("/api/reports/verify-ai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Demo-Role": role,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || "AWS AI verification failed.");
    }
    return data as AiSpotVerificationResult;
  },

  addReport: (
    report: Omit<Report, "id" | "createdAt" | "status" | "version">,
    role: Role
  ) =>
    apiFetch<{ ok: boolean; report: Report; reason?: string }>("/api/reports", role, {
      method: "POST",
      body: JSON.stringify(report),
    }),

  acceptReport: (reportId: string, responderId: string, role: Role) =>
    apiFetch<AcceptReportResult>(`/api/reports/${reportId}/accept`, role, {
      method: "POST",
      body: JSON.stringify({ responderId }),
    }),

  updateReportStatus: (
    reportId: string,
    status: ReportStatus,
    role: Role,
    resolutionNote?: string
  ) =>
    apiFetch<{ ok: boolean; report: Report; reason?: string }>(
      `/api/reports/${reportId}/status`,
      role,
      {
        method: "PATCH",
        body: JSON.stringify({ status, resolutionNote }),
      }
    ),

  markNotificationsRead: (role: Role) =>
    apiFetch<{ ok: boolean; notifications: AppNotification[] }>(
      "/api/notifications/read-all",
      role,
      { method: "POST" }
    ),

  parseDonationText: (text: string, role: Role) =>
    apiFetch<{
      agentName: string;
      parsedItems: Bundle["items"];
      confidence: number;
    }>("/api/agent/parse-donation", role, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  triageReport: (reportId: string, role: Role) =>
    apiFetch<StrandsTriageOutput>(`/api/agent/triage/${reportId}`, role),

  predictColdRisk: (
    area: string,
    minTempC: number,
    fog: boolean,
    role: Role
  ) =>
    apiFetch<SageMakerColdRisk>("/api/sagemaker/cold-risk", role, {
      method: "POST",
      body: JSON.stringify({ area, minTempC, fog }),
    }),

  checkCedar: (
    targetRole: Role,
    action: string,
    resource: string,
    role: Role
  ) =>
    apiFetch<CedarCheckResult>("/api/cedar/authorize", role, {
      method: "POST",
      body: JSON.stringify({ role: targetRole, action, resource }),
    }),

  exportS3Manifest: (role: Role) =>
    apiFetch<{
      bucket: string;
      key: string;
      generatedAt: string;
      summary: Record<string, number>;
      payload: unknown;
    }>("/api/s3/export-manifest", role),

  resetDemo: (role: Role) =>
    apiFetch<{ ok: boolean; state: BackendStateSnapshot }>("/api/reset", role, {
      method: "POST",
    }),
};
