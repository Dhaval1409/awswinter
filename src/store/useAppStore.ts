import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEMO_USERS,
  SEED_ALERTS,
  SEED_BUNDLES,
  SEED_NEEDS,
  SEED_NOTIFICATIONS,
  SEED_PLACES,
  SEED_REPORTS,
  SEED_STOCK,
} from "../data/seed.ts";
import { reliefApi, setApiAuthToken } from "../services/api.ts";
import {
  AcceptReportResult,
  AppNotification,
  AuthStatusInfo,
  Bundle,
  ClaimExecutionTrace,
  ClaimResult,
  ColdAlert,
  LiveWeatherSnapshot,
  Need,
  Place,
  Report,
  ReportStatus,
  Role,
  StockItem,
} from "../types/index.ts";

export type OfflineReportDraft = Omit<
  Report,
  "id" | "createdAt" | "status" | "version"
> & { localQueuedAt: string };

interface AppState {
  role: Role;
  currentUserId: string;
  currentUserName: string;
  authStatus: AuthStatusInfo;
  userCoords: { lat: number; lng: number } | null;
  liveWeather: LiveWeatherSnapshot | null;
  offlineReports: OfflineReportDraft[];
  loading: boolean;
  initialized: boolean;
  awsMode: string;
  places: Place[];
  stock: StockItem[];
  needs: Need[];
  bundles: Bundle[];
  reports: Report[];
  alerts: ColdAlert[];
  notifications: AppNotification[];
  traces: ClaimExecutionTrace[];

  setRole: (role: Role, userId: string, customName?: string) => Promise<{ ok: boolean; reason?: string }>;
  elevateRole: (
    role: "ngo" | "admin",
    passcode: string,
    userId?: string
  ) => Promise<{ ok: boolean; reason?: string }>;
  bootstrapAdminPasscode: (passcode: string) => Promise<{ ok: boolean; reason?: string }>;
  refreshAuthStatus: () => Promise<void>;
  refreshLiveWeather: () => Promise<void>;
  setUserCoords: (coords: { lat: number; lng: number } | null) => void;
  syncGlobalLocation: (coords: { lat: number; lng: number }) => Promise<void>;
  searchGlobalCity: (
    query: string
  ) => Promise<{ center: { lat: number; lng: number }; cityLabel: string } | null>;
  refreshState: () => Promise<void>;
  claimBundle: (
    bundleId: string,
    volunteerId: string,
    overrideRole?: Role,
    overrideToken?: string | null
  ) => Promise<ClaimResult>;
  releaseClaim: (bundleId: string) => Promise<void>;
  markPickedUp: (bundleId: string) => Promise<{ ok: boolean; reason?: string }>;
  markDelivered: (
    bundleId: string,
    needId: string,
    handoverOtp?: string
  ) => Promise<{ ok: boolean; reason?: string }>;
  addBundle: (b: Omit<Bundle, "id" | "version" | "status">) => Promise<Bundle | null>;
  upsertNeed: (n: Need) => Promise<void>;
  deleteNeed: (needId: string) => Promise<void>;
  verifyPlace: (placeId: string, approve: boolean) => Promise<void>;
  updateBeds: (placeId: string, bedsAvailable: number) => Promise<void>;
  tickExpiry: (fastForwardHours?: number) => Promise<string[]>;
  addReport: (
    r: Omit<Report, "id" | "createdAt" | "status" | "version">
  ) => Promise<Report | null>;
  queueOfflineReport: (
    r: Omit<Report, "id" | "createdAt" | "status" | "version">
  ) => void;
  syncOfflineReports: () => Promise<number>;
  acceptReport: (reportId: string, responderId: string) => Promise<AcceptReportResult>;
  updateReportStatus: (
    reportId: string,
    status: ReportStatus,
    resolutionNote?: string
  ) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  resetDemoData: () => Promise<void>;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      role: "visitor",
      currentUserId: DEMO_USERS[0].id,
      currentUserName: DEMO_USERS[0].name,
      authStatus: {
        passcodeConfigured: false,
        envPasscodeActive: false,
        privilegedRolesProtected: true,
      },
      userCoords: null,
      liveWeather: null,
      offlineReports: [],
      loading: false,
      initialized: false,
      awsMode: "in-memory-atomic-emulator",
      places: SEED_PLACES,
      stock: SEED_STOCK,
      needs: SEED_NEEDS,
      bundles: SEED_BUNDLES,
      reports: SEED_REPORTS,
      alerts: SEED_ALERTS,
      notifications: SEED_NOTIFICATIONS,
      traces: [],

      refreshAuthStatus: async () => {
        try {
          const authStatus = await reliefApi.getAuthStatus();
          set({ authStatus });
        } catch {
          // ignore offline
        }
      },

      refreshLiveWeather: async () => {
        try {
          const coords = get().userCoords;
          const liveWeather = await reliefApi.fetchLiveWeather(
            coords?.lat,
            coords?.lng
          );
          set({ liveWeather });
        } catch {
          // ignore offline
        }
      },

      setRole: async (role, userId, customName) => {
        if (role === "ngo" || role === "admin") {
          return {
            ok: false,
            reason: "NGO and Admin roles require passcode verification.",
          };
        }
        try {
          const session = await reliefApi.createSession({
            role,
            userId,
            name: customName,
          });
          if (session.ok && session.token) {
            setApiAuthToken(session.token);
            set({
              role: session.role,
              currentUserId: session.userId,
              currentUserName: session.displayName,
              authStatus: session.authStatus,
            });
            const snapshot = await reliefApi.fetchState(session.role);
            set({ ...snapshot, initialized: true });
            return { ok: true };
          }
          return { ok: false, reason: session.reason || "Session failed" };
        } catch {
          const fallbackUser =
            DEMO_USERS.find((u) => u.id === userId) || DEMO_USERS[0];
          set({
            role,
            currentUserId: userId,
            currentUserName: customName || fallbackUser.name,
          });
          return { ok: true };
        }
      },

      bootstrapAdminPasscode: async (passcode) => {
        const res = await reliefApi.bootstrapAdminPasscode(passcode);
        set({ authStatus: res.authStatus });
        return { ok: res.ok, reason: res.reason };
      },

      elevateRole: async (role, passcode, userId) => {
        const res = await reliefApi.elevateRole({ role, passcode, userId });
        set({ authStatus: res.authStatus });
        if (res.ok && res.token) {
          setApiAuthToken(res.token);
          set({
            role: res.role,
            currentUserId: res.userId,
            currentUserName: res.displayName,
          });
          try {
            const snapshot = await reliefApi.fetchState(res.role);
            set({ ...snapshot, initialized: true });
          } catch {
            // ignore
          }
          return { ok: true };
        }
        return { ok: false, reason: res.reason || "Verification failed." };
      },

      setUserCoords: (coords) => set({ userCoords: coords }),

      syncGlobalLocation: async (coords) => {
        set({ userCoords: coords });
        try {
          const [liveWeather, nearby] = await Promise.all([
            reliefApi.fetchLiveWeather(coords.lat, coords.lng),
            reliefApi.fetchNearbyPlaces({ lat: coords.lat, lng: coords.lng }),
          ]);
          const existing = get().places;
          const merged = [...existing];
          for (const p of nearby.places) {
            if (!merged.some((e) => e.id === p.id)) {
              merged.push(p);
            }
          }
          set({ liveWeather, places: merged });
        } catch {
          // ignore offline
        }
      },

      searchGlobalCity: async (query) => {
        try {
          const nearby = await reliefApi.fetchNearbyPlaces({ query });
          set({ userCoords: nearby.center });
          const liveWeather = await reliefApi
            .fetchLiveWeather(nearby.center.lat, nearby.center.lng)
            .catch(() => get().liveWeather);
          const existing = get().places;
          const merged = [...existing];
          for (const p of nearby.places) {
            if (!merged.some((e) => e.id === p.id)) {
              merged.push(p);
            }
          }
          set({ liveWeather, places: merged });
          return { center: nearby.center, cityLabel: nearby.cityLabel };
        } catch {
          return null;
        }
      },

      refreshState: async () => {
        const { role, userCoords } = get();
        set({ loading: true });
        try {
          const [snapshot, authStatus, liveWeather] = await Promise.all([
            reliefApi.fetchState(role),
            reliefApi.getAuthStatus().catch(() => get().authStatus),
            reliefApi
              .fetchLiveWeather(userCoords?.lat, userCoords?.lng)
              .catch(() => get().liveWeather),
          ]);
          set({
            ...snapshot,
            authStatus,
            liveWeather,
            initialized: true,
            loading: false,
          });
        } catch {
          set({ loading: false, initialized: true });
        }
      },

      claimBundle: async (bundleId, volunteerId, overrideRole, overrideToken) => {
        const roleToUse = overrideRole || get().role;
        const result = await reliefApi.claimBundle(
          bundleId,
          volunteerId,
          roleToUse,
          overrideToken
        );
        await get().refreshState();
        return result;
      },

      releaseClaim: async (bundleId) => {
        await reliefApi.releaseClaim(bundleId, get().role);
        await get().refreshState();
      },

      markPickedUp: async (bundleId) => {
        const res = await reliefApi.markPickedUp(bundleId, get().role);
        await get().refreshState();
        return { ok: res.ok, reason: res.reason };
      },

      markDelivered: async (bundleId, needId, handoverOtp) => {
        const res = await reliefApi.markDelivered(
          bundleId,
          needId,
          get().role,
          handoverOtp
        );
        await get().refreshState();
        return { ok: res.ok, reason: res.reason };
      },

      addBundle: async (b) => {
        const res = await reliefApi.addBundle(b, get().role);
        await get().refreshState();
        return res.ok ? res.bundle : null;
      },

      upsertNeed: async (n) => {
        await reliefApi.upsertNeed(n, get().role);
        await get().refreshState();
      },

      deleteNeed: async (needId) => {
        await reliefApi.deleteNeed(needId, get().role);
        await get().refreshState();
      },

      verifyPlace: async (placeId, approve) => {
        await reliefApi.verifyPlace(placeId, approve, get().role);
        await get().refreshState();
      },

      updateBeds: async (placeId, bedsAvailable) => {
        await reliefApi.updateBeds(placeId, bedsAvailable, get().role);
        await get().refreshState();
      },

      tickExpiry: async (fastForwardHours = 0) => {
        const res = await reliefApi.expireTick(get().role, fastForwardHours);
        await get().refreshState();
        return res.expiredIds || [];
      },

      addReport: async (r) => {
        const res = await reliefApi.addReport(r, get().role);
        await get().refreshState();
        return res.ok ? res.report : null;
      },

      queueOfflineReport: (r) => {
        set((state) => ({
          offlineReports: [
            { ...r, localQueuedAt: new Date().toISOString() },
            ...state.offlineReports,
          ],
        }));
      },

      syncOfflineReports: async () => {
        const queued = get().offlineReports;
        if (queued.length === 0) return 0;
        let synced = 0;
        const remaining: OfflineReportDraft[] = [];

        if (get().role === "visitor") {
          await get().setRole("donor", "u_donor_riya");
        }

        for (const item of queued) {
          try {
            const { localQueuedAt: _ignored, ...payload } = item;
            const res = await reliefApi.addReport(payload, get().role);
            if (res.ok) {
              synced += 1;
            } else {
              remaining.push(item);
            }
          } catch {
            remaining.push(item);
          }
        }
        set({ offlineReports: remaining });
        if (synced > 0) {
          await get().refreshState();
        }
        return synced;
      },

      acceptReport: async (reportId, responderId) => {
        const res = await reliefApi.acceptReport(reportId, responderId, get().role);
        await get().refreshState();
        return res;
      },

      updateReportStatus: async (reportId, status, resolutionNote) => {
        await reliefApi.updateReportStatus(
          reportId,
          status,
          get().role,
          resolutionNote
        );
        await get().refreshState();
      },

      markNotificationsRead: async () => {
        const res = await reliefApi.markNotificationsRead(get().role);
        set({ notifications: res.notifications });
      },

      resetDemoData: async () => {
        const res = await reliefApi.resetDemo(get().role);
        if (res.ok) {
          set({ ...res.state });
        }
      },
    }),
    {
      name: "blanket-connect-storage-v2",
      partialize: (state) => ({
        userCoords: state.userCoords,
        offlineReports: state.offlineReports,
      }),
    }
  )
);
