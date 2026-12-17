import {
  AcceptReportResult,
  AiSpotVerificationResult,
  AppNotification,
  AuthSessionResponse,
  AuthStatusInfo,
  Bundle,
  CedarCheckResult,
  ClaimExecutionTrace,
  ClaimResult,
  ColdAlert,
  LiveWeatherSnapshot,
  Need,
  Place,
  Report,
  ReportStatus,
  Role,
  SageMakerColdRisk,
  StockItem,
  StrandsTriageOutput,
  StrandsVoiceReportParse,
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

let inMemoryAuthToken: string | null = null;

export function setApiAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function getApiAuthToken() {
  return inMemoryAuthToken;
}

async function apiFetch<T>(
  url: string,
  _role: Role,
  options?: RequestInit & { overrideToken?: string | null }
): Promise<T> {
  const tokenToUse =
    options?.overrideToken !== undefined ? options.overrideToken : inMemoryAuthToken;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (tokenToUse) {
    headers["Authorization"] = `Bearer ${tokenToUse}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json();
  if (!res.ok && res.status !== 409 && res.status !== 403 && res.status !== 401) {
    throw new Error(data?.reason || `Request failed (${res.status})`);
  }
  return data as T;
}

export const reliefApi = {
  getAuthStatus: async (): Promise<AuthStatusInfo> => {
    const res = await fetch("/api/auth/status");
    return (await res.json()) as AuthStatusInfo;
  },

  createSession: async (params: {
    role: "visitor" | "donor" | "volunteer";
    userId?: string;
    name?: string;
  }): Promise<AuthSessionResponse> => {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    return (await res.json()) as AuthSessionResponse;
  },

  bootstrapAdminPasscode: async (passcode: string) => {
    const res = await fetch("/api/auth/bootstrap-admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    return (await res.json()) as {
      ok: boolean;
      reason?: string;
      authStatus: AuthStatusInfo;
    };
  },

  elevateRole: async (params: {
    role: "ngo" | "admin";
    passcode: string;
    userId?: string;
  }): Promise<AuthSessionResponse> => {
    const res = await fetch("/api/auth/elevate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    return (await res.json()) as AuthSessionResponse;
  },

  fetchLiveWeather: async (lat?: number, lng?: number): Promise<LiveWeatherSnapshot> => {
    const qs =
      lat !== undefined && lng !== undefined
        ? `?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
        : "";
    const res = await fetch(`/api/weather/live${qs}`);
    return (await res.json()) as LiveWeatherSnapshot;
  },

  fetchNearbyPlaces: async (params: {
    lat?: number;
    lng?: number;
    query?: string;
  }): Promise<{
    center: { lat: number; lng: number };
    cityLabel: string;
    places: Place[];
  }> => {
    const sp = new URLSearchParams();
    if (params.lat !== undefined && params.lng !== undefined) {
      sp.set("lat", String(params.lat));
      sp.set("lng", String(params.lng));
    }
    if (params.query) {
      sp.set("q", params.query);
    }
    const res = await fetch(`/api/places/nearby?${sp.toString()}`);
    return (await res.json()) as {
      center: { lat: number; lng: number };
      cityLabel: string;
      places: Place[];
    };
  },

  fetchState: (role: Role) =>
    apiFetch<BackendStateSnapshot>("/api/state", role),

  claimBundle: (
    bundleId: string,
    volunteerId: string,
    role: Role,
    overrideToken?: string | null
  ) =>
    apiFetch<ClaimResult>(`/api/bundles/${bundleId}/claim`, role, {
      method: "POST",
      body: JSON.stringify({ volunteerId }),
      overrideToken,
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

  markDelivered: (
    bundleId: string,
    targetNeedId: string,
    role: Role,
    handoverOtp?: string
  ) =>
    apiFetch<{ ok: boolean; bundle: Bundle; updatedNeed?: Need; reason?: string }>(
      `/api/bundles/${bundleId}/deliver`,
      role,
      {
        method: "POST",
        body: JSON.stringify({ targetNeedId, handoverOtp }),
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
    _role: Role
  ): Promise<AiSpotVerificationResult> => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (inMemoryAuthToken) {
      headers["Authorization"] = `Bearer ${inMemoryAuthToken}`;
    }
    const res = await fetch("/api/reports/verify-ai", {
      method: "POST",
      headers,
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

  parseVoiceReport: (text: string, role: Role) =>
    apiFetch<StrandsVoiceReportParse>("/api/agent/parse-report", role, {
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
