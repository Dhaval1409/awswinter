import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  FastForward,
  PackageCheck,
  Timer,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "../components/common/RouterContext.tsx";
import {
  EmptyState,
  HeroWavePattern,
  SegmentedControl,
} from "../components/ui/MidnightUI.tsx";
import { DEMO_USERS } from "../data/seed.ts";
import { AHMEDABAD_CENTER, formatDistance, haversineKm } from "../lib/geo.ts";
import { formatCountdown } from "../lib/time.ts";
import { reliefApi } from "../services/api.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { BundleStatus, ClaimExecutionTrace } from "../types/index.ts";

export function BundlesPage() {
  const { navigate } = useRouter();
  const {
    role,
    currentUserId,
    setRole,
    bundles,
    places,
    userCoords,
    claimBundle,
    tickExpiry,
  } = useAppStore();

  const [statusFilter, setStatusFilter] = useState<BundleStatus | "all">("available");
  const [raceBundleId, setRaceBundleId] = useState<string>("");
  const [racing, setRacing] = useState(false);
  const [raceLog, setRaceLog] = useState<ClaimExecutionTrace[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const availableBundles = useMemo(
    () => bundles.filter((b) => b.status === "available"),
    [bundles]
  );

  useEffect(() => {
    if (
      availableBundles.length > 0 &&
      !availableBundles.some((b) => b.id === raceBundleId)
    ) {
      setRaceBundleId(availableBundles[0].id);
    }
  }, [availableBundles, raceBundleId]);

  const refCoords = userCoords || AHMEDABAD_CENTER;

  const filteredBundles = useMemo(() => {
    return bundles
      .filter((b) => statusFilter === "all" || b.status === statusFilter)
      .map((bundle) => {
        const place = places.find((p) => p.id === bundle.pickupPlaceId);
        const distanceKm = place
          ? haversineKm(refCoords.lat, refCoords.lng, place.lat, place.lng)
          : 999;
        return { bundle, place, distanceKm };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [bundles, places, statusFilter, refCoords]);

  const handleSingleClaim = async (bundleId: string) => {
    let volunteerId = currentUserId;
    if (role !== "volunteer") {
      await setRole("volunteer", "u_vol_karan");
      volunteerId = "u_vol_karan";
    }
    const res = await claimBundle(bundleId, volunteerId, "volunteer");
    if (res.ok) {
      toast.success("Pickup reserved for 3 hours! Open My Pickups to deliver.");
    } else {
      const sugPlace = res.suggestion
        ? places.find((p) => p.id === res.suggestion?.pickupPlaceId)?.name
        : null;
      toast.error(
        res.suggestion
          ? `Already claimed by another volunteer. Next closest: ${sugPlace}.`
          : res.reason || "Already claimed."
      );
    }
  };

  const handleSimulateRace = async () => {
    const targetId = raceBundleId || availableBundles[0]?.id;
    if (!targetId) {
      toast.info("No available bundles left. Click Fast-Forward 3h or Reset Demo.");
      return;
    }

    setRacing(true);
    try {
      const [sessKaran, sessMeera] = await Promise.all([
        reliefApi.createSession({ role: "volunteer", userId: "u_vol_karan" }),
        reliefApi.createSession({ role: "volunteer", userId: "u_vol_meera" }),
      ]);
      const fire = async (volunteerId: string, token?: string) => {
        await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 45)));
        return claimBundle(targetId, volunteerId, "volunteer", token || null);
      };

      const [resKaran, resMeera] = await Promise.all([
        fire("u_vol_karan", sessKaran.token),
        fire("u_vol_meera", sessMeera.token),
      ]);

      const newTraces = [resKaran.trace, resMeera.trace].filter(
        (t): t is ClaimExecutionTrace => Boolean(t)
      );
      setRaceLog(newTraces);

      const winner = resKaran.ok ? resKaran : resMeera.ok ? resMeera : null;
      const loser = !resKaran.ok ? resKaran : !resMeera.ok ? resMeera : null;

      if (winner) {
        toast.success(`${winner.trace?.volunteerName} locked the pickup first!`);
      }
      if (loser) {
        toast.info(
          `${loser.trace?.volunteerName} prevented from double-booking (HTTP 409).`
        );
      }
    } finally {
      setRacing(false);
    }
  };

  const handleFastForward = async () => {
    const released = await tickExpiry(3);
    if (released.length > 0) {
      toast.success(
        `${released.length} expired pickup(s) released back to Available.`
      );
    } else {
      toast.info("No active pickups expired in the 3-hour window.");
    }
  };

  const karanResult = raceLog.find((r) => r.volunteerId === "u_vol_karan");
  const meeraResult = raceLog.find((r) => r.volunteerId === "u_vol_meera");

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-tight">
          Volunteer Pickups
        </h1>

        <button
          type="button"
          onClick={() => navigate("/my-claims")}
          className="px-4 h-9 text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full whitespace-nowrap"
        >
          My Pickups
        </button>
      </div>

      {/* Compact Two-Volunteer Race-Condition Demo Panel */}
      <section className="relative overflow-hidden bg-[#111113] dark:bg-[#1F1F23] text-white rounded-[20px] p-3.5 space-y-3">
        <HeroWavePattern />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400">
              <Zap className="w-3.5 h-3.5" strokeWidth={2} />
              Atomic DynamoDB Lock Demo
            </div>
            <h2 className="text-[15px] font-bold tracking-tight">
              Karan vs Meera — Simultaneous Claim Test
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={raceBundleId}
              onChange={(e) => setRaceBundleId(e.target.value)}
              aria-label="Choose bundle for race simulation"
              className="px-3 h-9 text-xs font-medium bg-white/10 border border-white/15 text-white rounded-xl"
            >
              {availableBundles.length === 0 ? (
                <option value="" className="text-zinc-900">
                  No available bundles
                </option>
              ) : (
                availableBundles.map((b) => (
                  <option key={b.id} value={b.id} className="text-zinc-900">
                    {b.donorName} ({places.find((p) => p.id === b.pickupPlaceId)?.area})
                  </option>
                ))
              )}
            </select>

            <button
              type="button"
              onClick={handleSimulateRace}
              disabled={racing || availableBundles.length === 0}
              className="px-4 h-9 text-xs font-bold text-zinc-950 bg-[#F59E0B] hover:opacity-90 disabled:opacity-50 rounded-full whitespace-nowrap"
            >
              {racing ? "Racing..." : "Simulate Claim Race"}
            </button>

            <button
              type="button"
              onClick={handleFastForward}
              className="inline-flex items-center gap-1 px-3 h-9 text-xs font-semibold text-white border border-white/20 hover:bg-white/10 rounded-full whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5" strokeWidth={1.75} />
              +3h
            </button>
          </div>
        </div>

        {/* Compact Avatar Face-Off */}
        <div className="relative z-10 grid grid-cols-2 gap-2">
          {[
            { id: "u_vol_karan", name: "Karan Patel", initials: "KP", res: karanResult },
            { id: "u_vol_meera", name: "Meera Joshi", initials: "MJ", res: meeraResult },
          ].map((v) => {
            const won = v.res?.ok === true;
            const lost = v.res?.ok === false;
            return (
              <motion.div
                key={v.id}
                animate={
                  won
                    ? { scale: [0.97, 1.02, 1] }
                    : lost
                    ? { x: [0, -5, 5, -3, 3, 0] }
                    : { scale: 1, x: 0 }
                }
                transition={{ duration: 0.3 }}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                  won
                    ? "bg-[#16A34A]/20 border-[#4ADE80]/50"
                    : lost
                    ? "bg-[#E5484D]/15 border-[#FF6369]/40"
                    : "bg-white/5 border-white/10"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${
                      won
                        ? "bg-[#4ADE80] text-zinc-950"
                        : lost
                        ? "bg-[#FF6369] text-zinc-950"
                        : "bg-white text-zinc-950"
                    }`}
                  >
                    {v.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{v.name}</div>
                    <div className="text-[11px] text-zinc-300 truncate">
                      {!v.res
                        ? "Ready"
                        : won
                        ? "Locked (OK)"
                        : "Blocked (409)"}
                    </div>
                  </div>
                </div>

                {v.res && (
                  <div className="hidden sm:flex items-center gap-1 shrink-0 font-mono text-[10px]">
                    {won ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-[#FF6369]" />
                    )}
                    <span className="text-zinc-300">{v.res.latencyMs}ms</span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Filter Segmented Control */}
      <SegmentedControl
        layoutId="bundles-status-tabs"
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: "available", label: "Available" },
          { value: "claimed", label: "Claimed" },
          { value: "delivered", label: "Delivered" },
          { value: "all", label: "All" },
        ]}
      />

      {/* Compact Bundle Grid */}
      {filteredBundles.length === 0 ? (
        <EmptyState
          icon={<PackageCheck className="w-5 h-5" strokeWidth={1.75} />}
          title="No bundles in this tab"
          description="Try switching status tabs or use +3h to release expired holds."
          ctaLabel="View All Bundles"
          onCta={() => setStatusFilter("all")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredBundles.map(({ bundle, place, distanceKm }) => {
            const claimedUser = DEMO_USERS.find((u) => u.id === bundle.claimedBy);
            const isAvailable = bundle.status === "available";
            return (
              <div
                key={bundle.id}
                className="midnight-card p-3 flex flex-col justify-between space-y-2.5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-[var(--ink-soft)] truncate">
                      From <strong className="text-[var(--ink)]">{bundle.donorName}</strong>
                    </span>
                    <span
                      className={`font-semibold capitalize whitespace-nowrap ${
                        isAvailable
                          ? "text-[#16A34A] dark:text-[#4ADE80]"
                          : bundle.status === "claimed" || bundle.status === "picked_up"
                          ? "text-[var(--accent-ink)]"
                          : "text-[var(--ink-soft)]"
                      }`}
                    >
                      {bundle.status.replace("_", " ")}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {bundle.items.map((item, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[11px] font-semibold capitalize"
                      >
                        {item.quantity} {item.ageGroup} {item.category}
                      </span>
                    ))}
                  </div>

                  <p className="text-[12px] text-[var(--ink-soft)] truncate">
                    Pickup: <strong className="text-[var(--ink)]">{place?.name || "Hub"}</strong> ·{" "}
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {formatDistance(distanceKm)}
                    </span>
                  </p>

                  {bundle.note && (
                    <p className="text-[11.5px] text-[var(--ink-soft)] line-clamp-2 leading-snug">
                      {bundle.note}
                    </p>
                  )}

                  {bundle.status === "claimed" && bundle.claimExpiresAt && (
                    <div className="flex items-center justify-between text-[11px] text-[var(--accent-ink)] bg-[var(--accent-soft)] px-2.5 py-1.5 rounded-xl tabular-nums">
                      <span className="font-medium truncate">{claimedUser?.name}</span>
                      <span className="inline-flex items-center gap-1 font-mono font-bold whitespace-nowrap">
                        <Timer className="w-3 h-3" strokeWidth={1.75} />
                        {formatCountdown(bundle.claimExpiresAt, nowMs)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {place ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/places/${place.id}`)}
                      className="text-xs font-semibold text-[var(--ink-soft)] hover:text-[var(--ink)] truncate"
                    >
                      View Hub →
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={() => handleSingleClaim(bundle.id)}
                    disabled={!isAvailable}
                    className="hit-44 px-4 h-9 text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white hover:opacity-90 disabled:bg-[var(--surface-subtle)] disabled:text-[var(--ink-soft)] rounded-full transition-opacity whitespace-nowrap shrink-0"
                  >
                    {isAvailable ? "Claim" : "Claimed"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
