import { motion } from "framer-motion";
import {
  AlertTriangle,
  BedDouble,
  Clock,
  HandHeart,
  MapPin,
  MapPinPlus,
  PackageCheck,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "../components/common/RouterContext.tsx";
import {
  HeroWavePattern,
  PlaceRow,
} from "../components/ui/MidnightUI.tsx";
import { DEMO_USERS } from "../data/seed.ts";
import { AHMEDABAD_CENTER, haversineKm } from "../lib/geo.ts";
import { formatCountdown } from "../lib/time.ts";
import { useAppStore } from "../store/useAppStore.ts";

export function LandingPage() {
  const { navigate } = useRouter();
  const {
    role,
    currentUserId,
    places,
    needs,
    bundles,
    reports,
    alerts,
    userCoords,
  } = useAppStore();

  const [heroSearch, setHeroSearch] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const currentUser =
    DEMO_USERS.find((u) => u.id === currentUserId) || DEMO_USERS[0];
  const firstName = currentUser.name.split(" ")[0];

  const verifiedPlaces = useMemo(
    () => places.filter((p) => p.verified),
    [places]
  );

  const openBeds = useMemo(
    () =>
      verifiedPlaces
        .filter((p) => p.type === "shelter")
        .reduce((sum, p) => sum + (p.bedsAvailable ?? 0), 0),
    [verifiedPlaces]
  );

  const urgentNeedsCount = useMemo(
    () =>
      needs.filter(
        (n) => n.priority === "urgent" && n.quantityFulfilled < n.quantityNeeded
      ).length,
    [needs]
  );

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status !== "resolved").length,
    [reports]
  );

  const availableBundlesCount = useMemo(
    () => bundles.filter((b) => b.status === "available").length,
    [bundles]
  );

  const refCoords = userCoords || AHMEDABAD_CENTER;

  const nearbyPlaces = useMemo(
    () =>
      verifiedPlaces
        .map((place) => ({
          place,
          distanceKm: haversineKm(
            refCoords.lat,
            refCoords.lng,
            place.lat,
            place.lng
          ),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 3),
    [verifiedPlaces, refCoords]
  );

  const timelineBundles = useMemo(() => {
    const active = bundles.filter(
      (b) => b.status === "claimed" || b.status === "picked_up"
    );
    const ready = bundles.filter((b) => b.status === "available");
    return [...active, ...ready].slice(0, 3);
  }, [bundles]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/map?q=${encodeURIComponent(q)}` : "/map");
  };

  const isNgoOrAdmin = role === "ngo" || role === "admin";

  return (
    <div className="space-y-4">
      {/* 1. Slim Hero Card (~116px) */}
      <section className="relative overflow-hidden bg-[#111113] dark:bg-[#1F1F23] text-white rounded-[20px] p-3.5 space-y-2.5">
        <HeroWavePattern />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <h1 className="text-[20px] font-bold tracking-tight leading-tight truncate">
            Hi, {firstName}
          </h1>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-amber-400 text-[11px] font-semibold whitespace-nowrap shrink-0 tabular-nums">
            Tonight {alerts[0]?.minTempC ?? 8}°C
          </span>
        </div>

        {/* Compact Search Bar (40px) + Filter Button (36px hit-44) */}
        <form
          onSubmit={handleHeroSearch}
          className="relative z-10 flex items-center gap-1.5 bg-white text-zinc-950 rounded-full h-10 pl-3.5 pr-1 shadow-md"
        >
          <Search className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={1.75} />
          <input
            type="text"
            value={heroSearch}
            onChange={(e) => setHeroSearch(e.target.value)}
            placeholder="Search area or shelter..."
            className="flex-1 min-w-0 bg-transparent text-[13px] font-medium text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search and filter shelters on map"
            className="hit-44 w-8 h-8 rounded-full bg-[#111113] text-white flex items-center justify-center shrink-0 hover:opacity-90"
          >
            <SlidersHorizontal className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </form>
      </section>

      {/* 2. 3 Compact Stat Tiles (64px tall) */}
      <section className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => navigate("/needs")}
          className="rounded-[16px] bg-[#111113] dark:bg-[#1F1F23] text-white p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center justify-between w-full">
            <AlertTriangle className="w-4 h-4 text-amber-400" strokeWidth={1.75} />
            <span className="text-[20px] font-bold tabular-nums leading-none">
              {urgentNeedsCount}
            </span>
          </div>
          <span className="text-[11px] font-medium text-zinc-300 truncate">
            Urgent Needs
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/map?beds=1")}
          className="midnight-card p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center justify-between w-full">
            <BedDouble className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" strokeWidth={1.75} />
            <span className="text-[20px] font-bold tabular-nums leading-none">
              {openBeds}
            </span>
          </div>
          <span className="text-[11px] font-medium text-[var(--ink-soft)] truncate">
            Beds Open
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate(isNgoOrAdmin ? "/reports" : "/bundles")}
          className="rounded-[16px] bg-[var(--accent-soft)] border border-amber-300/50 dark:border-amber-800/50 text-[var(--ink)] p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center justify-between w-full">
            {isNgoOrAdmin ? (
              <MapPinPlus className="w-4 h-4 text-[var(--accent-ink)]" strokeWidth={1.75} />
            ) : (
              <PackageCheck className="w-4 h-4 text-[var(--accent-ink)]" strokeWidth={1.75} />
            )}
            <span className="text-[20px] font-bold tabular-nums leading-none">
              {isNgoOrAdmin ? openReportsCount : availableBundlesCount}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-[var(--accent-ink)] truncate">
            {isNgoOrAdmin ? "Reports" : "Pickups"}
          </span>
        </button>
      </section>

      {/* Compact Quick Action Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => navigate("/donate")}
          className="h-9 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <HandHeart className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
          Donate
        </button>
        <button
          type="button"
          onClick={() => navigate("/report")}
          className="h-9 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <MapPin className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
          Spot &amp; Pin
        </button>
        <button
          type="button"
          onClick={() => navigate("/bundles")}
          className="h-9 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <PackageCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
          Claim Pickup
        </button>
      </div>

      {/* 3. Today Compact Timeline + Nearby Shelters */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight">Today</h2>
            <button
              type="button"
              onClick={() => navigate("/bundles")}
              className="text-xs font-semibold text-[var(--accent-ink)] hover:underline"
            >
              See all →
            </button>
          </div>

          <div className="space-y-2">
            {timelineBundles.map((bundle, idx) => {
              const pickupPlace = places.find(
                (p) => p.id === bundle.pickupPlaceId
              );
              const claimedUser = DEMO_USERS.find(
                (u) => u.id === bundle.claimedBy
              );
              const isActive = idx === 0;
              const itemsTitle = bundle.items
                .map((i) => `${i.quantity} ${i.ageGroup} ${i.category}`)
                .join(" + ");

              return (
                <div key={bundle.id} className="flex gap-2.5 items-stretch">
                  {/* Thin 1.5px Dot Rail */}
                  <div className="flex flex-col items-center pt-4">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isActive
                          ? "bg-[var(--accent)] ring-3 ring-[var(--accent)]/20"
                          : "bg-[var(--line)]"
                      }`}
                    />
                    {idx < timelineBundles.length - 1 && (
                      <span className="w-[1.5px] flex-1 bg-[var(--line)] mt-1.5 rounded-full" />
                    )}
                  </div>

                  {/* Compact 2-Line Card (~64px) */}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    onClick={() =>
                      navigate(
                        bundle.status === "claimed" ? "/my-claims" : "/bundles"
                      )
                    }
                    className={`flex-1 min-w-0 text-left p-2.5 rounded-[16px] transition-all space-y-1 ${
                      isActive
                        ? "bg-[#111113] dark:bg-[#1F1F23] text-white"
                        : "midnight-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold capitalize truncate">
                        {itemsTitle}
                      </span>
                      {bundle.claimExpiresAt ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[11px] font-semibold tabular-nums shrink-0">
                          <Clock className="w-3 h-3" strokeWidth={1.75} />
                          {formatCountdown(bundle.claimExpiresAt, nowMs)}
                        </span>
                      ) : (
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            isActive ? "text-amber-400" : "text-[var(--ink-soft)]"
                          }`}
                        >
                          {bundle.status === "picked_up" ? "On route" : "3h hold"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[12px] truncate ${
                          isActive ? "text-zinc-400" : "text-[var(--ink-soft)]"
                        }`}
                      >
                        {pickupPlace?.name || "Collection Hub"} ·{" "}
                        {bundle.status.replace("_", " ")}
                      </span>

                      <div className="flex items-center -space-x-1.5 shrink-0">
                        <span className="w-[22px] h-[22px] rounded-full bg-amber-400 text-zinc-950 text-[9px] font-bold flex items-center justify-center ring-2 ring-[#111113]">
                          {claimedUser
                            ? claimedUser.name.slice(0, 2).toUpperCase()
                            : "KP"}
                        </span>
                        <span className="w-[22px] h-[22px] rounded-full bg-zinc-700 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-[#111113]">
                          MJ
                        </span>
                      </div>
                    </div>
                  </motion.button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Nearby Places List */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight">Nearby Shelters</h2>
            <button
              type="button"
              onClick={() => navigate("/map")}
              className="text-xs font-semibold text-[var(--accent-ink)] hover:underline"
            >
              See all →
            </button>
          </div>

          <div className="space-y-2">
            {nearbyPlaces.map(({ place, distanceKm }) => (
              <PlaceRow
                key={place.id}
                place={place}
                distanceKm={distanceKm}
                onOpen={() => navigate(`/places/${place.id}`)}
              />
            ))}
          </div>

          {/* Slim Field Story Banner */}
          <div className="midnight-card p-2.5 flex items-center gap-3">
            <img
              src="/src/assets/images/hero_winter_relief_1797493560737.jpg"
              alt="Volunteers handing warm blankets to elderly residents in Ahmedabad"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-xl object-cover shrink-0 bg-zinc-900"
            />
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-semibold leading-tight truncate">
                Spot someone in the cold?
              </div>
              <p className="text-[11.5px] text-[var(--ink-soft)] line-clamp-2 mt-0.5 leading-snug">
                Upload 2–3 street photos so AI flags the spot for nearby volunteers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/report")}
              className="h-9 px-3.5 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold shrink-0"
            >
              Pin Spot
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
