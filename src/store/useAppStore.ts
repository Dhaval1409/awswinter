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
import { reliefApi } from "../services/api.ts";
import {
  AcceptReportResult,
  AppNotification,
  Bundle,
  ClaimExecutionTrace,
  ClaimResult,
  ColdAlert,
  Need,
  Place,
  Report,
  ReportStatus,
  Role,
  StockItem,
} from "../types/index.ts";

interface AppState {
  role: Role;
  currentUserId: string;
  userCoords: { lat: number; lng: number } | null;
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

  setRole: (role: Role, userId: string) => Promise<void>;
  setUserCoords: (coords: { lat: number; lng: number } | null) => void;
  refreshState: () => Promise<void>;
  claimBundle: (bundleId: string, volunteerId: string, overrideRole?: Role) => Promise<ClaimResult>;
  releaseClaim: (bundleId: string) => Promise<void>;
  markPickedUp: (bundleId: string) => Promise<{ ok: boolean; reason?: string }>;
  markDelivered: (bundleId: string, needId: string) => Promise<{ ok: boolean; reason?: string }>;
  addBundle: (b: Omit<Bundle, "id" | "version" | "status">) => Promise<Bundle | null>;
  upsertNeed: (n: Need) => Promise<void>;
  deleteNeed: (needId: string) => Promise<void>;
  verifyPlace: (placeId: string, approve: boolean) => Promise<void>;
  updateBeds: (placeId: string, bedsAvailable: number) => Promise<void>;
  tickExpiry: (fastForwardHours?: number) => Promise<string[]>;
  addReport: (
    r: Omit<Report, "id" | "createdAt" | "status" | "version">
  ) => Promise<Report | null>;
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
      userCoords: null,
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

      setRole: async (role, userId) => {
        set({ role, currentUserId: userId });
        try {
          const snapshot = await reliefApi.fetchState(role);
          set({ ...snapshot, initialized: true });
        } catch {
          // Keep local fallback if offline
        }
      },

      setUserCoords: (coords) => set({ userCoords: coords }),

      refreshState: async () => {
        const { role } = get();
        set({ loading: true });
        try {
          const snapshot = await reliefApi.fetchState(role);
          set({ ...snapshot, initialized: true, loading: false });
        } catch {
          set({ loading: false, initialized: true });
        }
      },

      claimBundle: async (bundleId, volunteerId, overrideRole) => {
        const roleToUse = overrideRole || get().role;
        const result = await reliefApi.claimBundle(bundleId, volunteerId, roleToUse);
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
        return res;
      },

      markDelivered: async (bundleId, needId) => {
        const res = await reliefApi.markDelivered(bundleId, needId, get().role);
        await get().refreshState();
        return res;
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
        if (res.expiredIds.length > 0 || fastForwardHours > 0) {
          await get().refreshState();
        }
        return res.expiredIds;
      },

      addReport: async (r) => {
        const res = await reliefApi.addReport(r, get().role);
        await get().refreshState();
        return res.ok ? res.report : null;
      },

      acceptReport: async (reportId, responderId) => {
        const res = await reliefApi.acceptReport(reportId, responderId, get().role);
        await get().refreshState();
        return res;
      },

      updateReportStatus: async (reportId, status, resolutionNote) => {
        await reliefApi.updateReportStatus(reportId, status, get().role, resolutionNote);
        await get().refreshState();
      },

      markNotificationsRead: async () => {
        const res = await reliefApi.markNotificationsRead(get().role);
        set({ notifications: res.notifications });
      },

      resetDemoData: async () => {
        const res = await reliefApi.resetDemo(get().role);
        set({ ...res.state, initialized: true });
      },
    }),
    {
      name: "blanket-connect-prefs",
      partialize: (state) => ({
        role: state.role,
        currentUserId: state.currentUserId,
      }),
    }
  )
);
