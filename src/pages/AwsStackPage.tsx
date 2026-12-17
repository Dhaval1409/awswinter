import {
  Cloud,
  Database,
  Download,
  Lock,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { HeroWavePattern } from "../components/ui/MidnightUI.tsx";
import { reliefApi } from "../services/api.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { CedarCheckResult, Role } from "../types/index.ts";

export function AwsStackPage() {
  const { role, awsMode } = useAppStore();

  const [testRole, setTestRole] = useState<Role>("volunteer");
  const [testAction, setTestAction] = useState("ClaimBundle");
  const [cedarResult, setCedarResult] = useState<CedarCheckResult | null>(null);

  const [osQuery, setOsQuery] = useState("Shahibaug");
  const [osResults, setOsResults] = useState<
    { place: { id: string; name: string; area: string }; distanceKm: number | null }[]
  >([]);

  const handleTestCedar = async () => {
    const res = await reliefApi.checkCedar(
      testRole,
      testAction,
      "Resource::Demo",
      role
    );
    setCedarResult(res);
  };

  const handleOpenSearch = async () => {
    const res = await fetch(
      `/api/opensearch/places?q=${encodeURIComponent(osQuery)}&lat=23.0225&lng=72.5714`
    );
    const data = await res.json();
    setOsResults(data.results || []);
  };

  const handleExportS3 = async () => {
    const manifest = await reliefApi.exportS3Manifest(role);
    const blob = new Blob([JSON.stringify(manifest, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "s3-relief-manifest.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported S3 snapshot (${manifest.key}).`);
  };

  const openSourceStack = [
    {
      name: "AWS SAM CLI",
      role: "Infrastructure as Code in aws/template.yaml (HttpApi, Lambda, DynamoDB TTL, SNS, S3)",
    },
    {
      name: "LocalStack",
      role: "Local AWS cloud emulation via aws/docker-compose.localstack.yml & optional DYNAMODB_ENDPOINT",
    },
    {
      name: "Cedar Policies",
      role: "Fine-grained RBAC rules in aws/cedar/policies.cedar evaluated live on backend endpoints",
    },
    {
      name: "Strands Agents",
      role: "Agentic donation parser, Spot & Photo Verification Agent (POST /api/reports/verify-ai), and triage router (/api/agent/*)",
    },
    {
      name: "OpenSearch",
      role: "Geo-distance & keyword index over verified Ahmedabad shelters (/api/opensearch/places)",
    },
    {
      name: "Finch / Firecracker / EKS Anywhere / Corretto",
      role: "Containerized Express + Lambda runtime parity for local or sovereign cluster deployment",
    },
  ];

  const awsCloudServices = [
    "Amazon Bedrock (Nova Lite · Spot & Photo Verification)",
    "Lambda + API Gateway",
    "DynamoDB (Conditional Writes & TTL)",
    "Amazon Cognito (Role Groups)",
    "Amazon S3 (Manifest Archival)",
    "SageMaker AI (Cold-Risk Endpoint)",
    "Amplify / ECS Fargate / EC2 / Lightsail",
  ];

  return (
    <div className="space-y-3.5">
      {/* Compact Dark Hero Banner */}
      <div className="relative overflow-hidden rounded-[20px] bg-[#111113] dark:bg-[#1F1F23] text-white p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <HeroWavePattern />
        <div className="relative z-10 space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
            <Server className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            AWS Live Backend ({awsMode})
          </div>
          <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight leading-tight">
            Open-Source &amp; AWS Cloud Parity
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportS3}
          className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 h-9 text-xs font-semibold text-zinc-950 bg-white hover:bg-amber-50 rounded-full whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          Export S3 Manifest
        </button>
      </div>

      {/* Stack Mapping Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 midnight-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--line)] bg-[var(--surface-subtle)] flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <Server className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
            Open-Source AWS Tooling (Zero Account Required)
          </div>
          <div className="divide-y divide-[var(--line)]">
            {openSourceStack.map((item) => (
              <div
                key={item.name}
                className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
              >
                <div className="font-bold text-[var(--ink)]">{item.name}</div>
                <div className="sm:col-span-2 text-[var(--ink-soft)] leading-relaxed">
                  {item.role}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 midnight-dark-card relative overflow-hidden p-6 space-y-4">
          <HeroWavePattern />
          <div className="relative z-10 flex items-center gap-2 text-sm font-bold text-amber-400">
            <Cloud className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            AWS Cloud Services Target
          </div>
          <ul className="relative z-10 space-y-2.5 text-xs text-zinc-200">
            {awsCloudServices.map((svc) => (
              <li key={svc} className="flex items-center gap-2.5">
                <Database
                  className="w-3.5 h-3.5 text-amber-400 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {svc}
              </li>
            ))}
          </ul>
          <div className="relative z-10 pt-3 border-t border-white/10 text-[11px] font-mono text-zinc-400 space-y-1">
            <div>SAM IaC: /aws/template.yaml</div>
            <div>LocalStack: /aws/docker-compose.localstack.yml</div>
            <div>Cedar Policy: /aws/cedar/policies.cedar</div>
          </div>
        </div>
      </div>

      {/* Interactive Testers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cedar Policy Evaluator */}
        <div className="lg:col-span-6 midnight-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <Lock className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
            <span>
              Live Cedar Policy Evaluator (
              <code className="font-mono text-xs text-[var(--ink-soft)]">
                POST /api/cedar/authorize
              </code>
              )
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={testRole}
              onChange={(e) => setTestRole(e.target.value as Role)}
              aria-label="Principal role"
              className="px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            >
              <option value="visitor">Principal: visitor</option>
              <option value="donor">Principal: donor</option>
              <option value="volunteer">Principal: volunteer</option>
              <option value="ngo">Principal: ngo</option>
              <option value="admin">Principal: admin</option>
            </select>
            <select
              value={testAction}
              onChange={(e) => setTestAction(e.target.value)}
              aria-label="Cedar action"
              className="px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            >
              <option value="ClaimBundle">Action: ClaimBundle</option>
              <option value="VerifyPlace">Action: VerifyPlace</option>
              <option value="ViewExactReportLocation">
                Action: ViewExactReportLocation
              </option>
              <option value="CreateDonation">Action: CreateDonation</option>
              <option value="UpdateBeds">Action: UpdateBeds</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleTestCedar}
            className="px-5 min-h-[44px] text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white hover:opacity-90 rounded-full"
          >
            Evaluate Cedar Policy
          </button>

          {cedarResult && (
            <div
              className={`p-4 rounded-2xl text-xs space-y-1 font-mono ${
                cedarResult.decision === "ALLOW"
                  ? "bg-[var(--success-soft)] text-[var(--success)]"
                  : "bg-[var(--danger-soft)] text-[var(--danger)]"
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
                {cedarResult.decision} · {cedarResult.policyId}
              </div>
              <div className="font-sans text-[var(--ink)]">{cedarResult.reason}</div>
            </div>
          )}
        </div>

        {/* OpenSearch Geo-Place Query */}
        <div className="lg:col-span-6 midnight-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <Search className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
            <span>
              OpenSearch Geo-Place Index (
              <code className="font-mono text-xs text-[var(--ink-soft)]">
                GET /api/opensearch/places
              </code>
              )
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={osQuery}
              onChange={(e) => setOsQuery(e.target.value)}
              placeholder="Search area or shelter..."
              className="flex-1 px-4 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            />
            <button
              type="button"
              onClick={handleOpenSearch}
              className="px-5 min-h-[44px] text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white hover:opacity-90 rounded-full shrink-0"
            >
              Query Index
            </button>
          </div>
          {osResults.length > 0 && (
            <div className="divide-y divide-[var(--line)] border border-[var(--line)] rounded-2xl text-xs overflow-hidden bg-[var(--bg)]">
              {osResults.map((r) => (
                <div
                  key={r.place.id}
                  className="px-4 py-3 flex items-center justify-between"
                >
                  <span className="font-medium text-[var(--ink)]">
                    {r.place.name} ({r.place.area})
                  </span>
                  <span className="font-mono text-[var(--ink-soft)] tabular-nums">
                    {r.distanceKm !== null ? `${r.distanceKm.toFixed(1)} km` : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
