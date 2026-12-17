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
  ThermometerSnowflake,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../components/common/LanguageContext.tsx";
import { useRouter } from "../components/common/RouterContext.tsx";
import {
  HeroWavePattern,
  PlaceRow,
} from "../components/ui/MidnightUI.tsx";
import { DEMO_USERS } from "../data/seed.ts";
import { AHMEDABAD_CENTER, haversineKm } from "../lib/geo.ts";
import { formatCountdown } from "../lib/time.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { BundleStatus } from "../types/index.ts";

function BundleStatusChip({ status }: { status: BundleStatus }) {
  if (status === "claimed") {
    return (
      <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] text-[10.5px] font-bold shrink-0">
        Claimed
      </span>
    );
  }
  if (status === "available") {
    return (
      <span className="px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[#16A34A] dark:text-[#4ADE80] text-[10.5px] font-bold shrink-0">
        Available
      </span>
    );
  }
  if (status === "delivered") {
    return (
      <span className="px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[#16A34A] dark:text-[#4ADE80] text-[10.5px] font-bold shrink-0">
        Delivered
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-soft)] text-[10.5px] font-semibold shrink-0">
      {status === "picked_up" ? "Ready" : "Expired"}
    </span>
  );
}

export function LandingPage() {
  const { navigate } = useRouter();
  const { t } = useLanguage();
  const {
    role,
    currentUserId,
    currentUserName,
    liveWeather,
    places,
    needs,
    bundles,
    reports,
    alerts,
    userCoords,
  } = useAppStore();

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const currentUser =
    DEMO_USERS.find((u) => u.id === currentUserId) || DEMO_USERS[0];
  const fullName = currentUserName || currentUser.name;
  const firstName = fullName.split(" ")[0];
  const liveTemp = liveWeather?.temperatureC ?? alerts[0]?.minTempC ?? 8;

  const topColdAlert = useMemo(
    () =>
      alerts.find((a) => a.level === "severe") ||
      alerts.find((a) => a.level === "warning") ||
      null,
    [alerts]
  );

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

  const openReports = useMemo(
    () => reports.filter((r) => r.status !== "resolved"),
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

  // Volunteer "Today" = strictly user's own claimed/picked_up bundles
  const myVolunteerPickups = useMemo(
    () =>
      bundles.filter(
        (b) =>
          b.claimedBy === currentUserId &&
          (b.status === "claimed" || b.status === "picked_up")
      ),
    [bundles, currentUserId]
  );

  // Donor / Citizen "My Donations" = bundles posted by this donor (or recent sample donations if visitor)
  const myDonations = useMemo(() => {
    const mine = bundles.filter(
      (b) =>
        b.donorName.toLowerCase() === fullName.toLowerCase() ||
        b.donorName.toLowerCase().includes(firstName.toLowerCase())
    );
    if (mine.length > 0) return mine.slice(0, 3);
    return bundles.filter((b) => b.status !== "expired").slice(0, 2);
  }, [bundles, fullName, firstName]);

  const isVolunteer = role === "volunteer";
  const isNgoOrAdmin = role === "ngo" || role === "admin";
  const isDonorOrVisitor = !isVolunteer && !isNgoOrAdmin;

  const renderBundleCard = (
    bundle: (typeof bundles)[number],
    idx: number,
    isDarkActive: boolean
  ) => {
    const pickupPlace = places.find((p) => p.id === bundle.pickupPlaceId);
    const claimedUser = DEMO_USERS.find((u) => u.id === bundle.claimedBy);
    const itemsTitle = bundle.items
      .map((i) => `${i.quantity} ${i.ageGroup} ${i.category}`)
      .join(" + ");

    return (
      <div key={bundle.id} className="flex gap-2.5 items-stretch">
        <div className="flex flex-col items-center pt-4">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              isDarkActive
                ? "bg-[var(--accent)] ring-3 ring-[var(--accent)]/20"
                : "bg-[var(--line)]"
            }`}
          />
          {idx < (isVolunteer ? myVolunteerPickups.length : myDonations.length) - 1 && (
            <span className="w-[1.5px] flex-1 bg-[var(--line)] mt-1.5 rounded-full" />
          )}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={() =>
            navigate(
              isVolunteer && (bundle.status === "claimed" || bundle.status === "picked_up")
                ? "/my-claims"
                : "/bundles"
            )
          }
          className={`flex-1 min-w-0 text-left p-2.5 rounded-[16px] transition-all space-y-1.5 ${
            isDarkActive
              ? "bg-[#111113] dark:bg-[#1F1F23] text-white"
              : "midnight-card"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-bold capitalize truncate">
              {itemsTitle}
            </span>
            {bundle.status === "claimed" && bundle.claimExpiresAt ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[11px] font-semibold tabular-nums shrink-0 whitespace-nowrap">
                <Clock className="w-3 h-3" strokeWidth={1.75} />
                Expires in {formatCountdown(bundle.claimExpiresAt, nowMs)}
              </span>
            ) : (
              <BundleStatusChip status={bundle.status} />
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[12px] truncate ${
                isDarkActive ? "text-zinc-400" : "text-[var(--ink-soft)]"
              }`}
            >
              {pickupPlace?.name || "Collection Hub"}
              {bundle.status === "claimed" && bundle.claimExpiresAt ? " · Claimed" : ""}
            </span>

            {claimedUser && (
              <span
                title={claimedUser.name}
                className="w-[22px] h-[22px] rounded-full bg-amber-400 text-zinc-950 text-[9px] font-bold flex items-center justify-center shrink-0"
              >
                {claimedUser.name.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
        </motion.button>
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* 1. Slim Hero Card + Direct Map Search Trigger */}
      <section className="relative overflow-hidden bg-[#111113] dark:bg-[#1F1F23] text-white rounded-[20px] p-3.5 space-y-2.5">
        <HeroWavePattern />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <h1 className="text-[20px] font-bold tracking-tight leading-tight truncate">
            {t("hiPrefix")}, {firstName}
          </h1>
          <button
            type="button"
            onClick={() => navigate("/alerts")}
            className="px-2.5 py-0.5 rounded-full bg-white/10 text-amber-400 text-[11px] font-semibold whitespace-nowrap shrink-0 tabular-nums hover:bg-white/15"
          >
            {t("tonight")} {liveTemp}°C
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate("/map")}
          aria-label="Open interactive shelter map and search"
          className="relative z-10 w-full flex items-center justify-between gap-2 bg-white text-zinc-950 rounded-full h-10 pl-3.5 pr-1 shadow-md text-left"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={1.75} />
            <span className="text-[13px] font-medium text-zinc-400 truncate">
              {t("searchPlaceholder")}
            </span>
          </span>
          <span className="w-8 h-8 rounded-full bg-[#111113] text-white flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-4 h-4" strokeWidth={1.75} />
          </span>
        </button>
      </section>

      {/* Cold Wave Alert Tappable Strip (visible when warning or severe alert exists) */}
      {topColdAlert && (
        <button
          type="button"
          onClick={() => navigate("/alerts")}
          className={`w-full px-3 py-2 rounded-[14px] border flex items-center justify-between gap-2 text-left text-xs transition-opacity hover:opacity-90 ${
            topColdAlert.level === "severe"
              ? "bg-[var(--danger-soft)] border-[#E5484D]/35 text-[#E5484D] dark:text-[#FF6369]"
              : "bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent-ink)]"
          }`}
        >
          <span className="flex items-center gap-2 font-semibold truncate">
            <ThermometerSnowflake className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">
              Cold wave {topColdAlert.level} tonight ·{" "}
              {topColdAlert.fog ? "Fog 2–6 AM" : `${topColdAlert.minTempC}°C min`}
            </span>
          </span>
          <span className="text-[11px] font-bold whitespace-nowrap shrink-0">
            Alerts →
          </span>
        </button>
      )}

      {/* Donor / Citizen Quick Action Pills sit right on top for fast action */}
      {isDonorOrVisitor && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/donate")}
            className="flex-1 h-9 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <HandHeart className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
            {t("donate")}
          </button>
          <button
            type="button"
            onClick={() => navigate("/report")}
            className="flex-1 h-9 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
            {t("reportSpot")}
          </button>
        </div>
      )}

      {/* 2. 3 Compact Stat Tiles (Only primary Urgent/Open tile is black; other two are white surface) */}
      <section className="grid grid-cols-3 gap-2">
        {isVolunteer ? (
          <>
            <button
              type="button"
              onClick={() => navigate("/bundles")}
              className="rounded-[16px] bg-[#111113] dark:bg-[#1F1F23] text-white p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <PackageCheck className="w-4 h-4 text-amber-400" strokeWidth={1.75} />
                <span className="text-[20px] font-bold tabular-nums leading-none">
                  {availableBundlesCount}
                </span>
              </div>
              <span className="text-[11px] font-medium text-zinc-300 truncate">
                {t("bundles")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/needs")}
              className="midnight-card p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <AlertTriangle className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} />
                <span className="text-[20px] font-bold tabular-nums leading-none">
                  {urgentNeedsCount}
                </span>
              </div>
              <span className="text-[11px] font-medium text-[var(--ink-soft)] truncate">
                {t("urgentNeeds")}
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
                {t("openBeds")}
              </span>
            </button>
          </>
        ) : isNgoOrAdmin ? (
          <>
            <button
              type="button"
              onClick={() => navigate("/reports")}
              className="rounded-[16px] bg-[#111113] dark:bg-[#1F1F23] text-white p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <MapPinPlus className="w-4 h-4 text-amber-400" strokeWidth={1.75} />
                <span className="text-[20px] font-bold tabular-nums leading-none">
                  {openReports.length}
                </span>
              </div>
              <span className="text-[11px] font-medium text-zinc-300 truncate">
                Open Reports
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/needs")}
              className="midnight-card p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <AlertTriangle className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} />
                <span className="text-[20px] font-bold tabular-nums leading-none">
                  {urgentNeedsCount}
                </span>
              </div>
              <span className="text-[11px] font-medium text-[var(--ink-soft)] truncate">
                {t("urgentNeeds")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/ngo")}
              className="midnight-card p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <BedDouble className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" strokeWidth={1.75} />
                <span className="text-[20px] font-bold tabular-nums leading-none">
                  {openBeds}
                </span>
              </div>
              <span className="text-[11px] font-medium text-[var(--ink-soft)] truncate">
                {t("openBeds")}
              </span>
            </button>
          </>
        ) : (
          <>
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
                {t("urgentNeeds")}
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
                {t("openBeds")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/bundles")}
              className="midnight-card p-2.5 h-[64px] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <PackageCheck className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} />
                <span className="text-[20px] font-bold tabular-nums leading-none">
                  {availableBundlesCount}
                </span>
              </div>
              <span className="text-[11px] font-medium text-[var(--ink-soft)] truncate">
                {t("bundles")}
              </span>
            </button>
          </>
        )}
      </section>

      {/* For Volunteer & NGO/Admin: keep Donate & Spot & Pin below stat tiles */}
      {!isDonorOrVisitor && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/donate")}
            className="flex-1 h-9 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <HandHeart className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
            {t("donate")}
          </button>
          <button
            type="button"
            onClick={() => navigate("/report")}
            className="flex-1 h-9 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
            {t("reportSpot")}
          </button>
        </div>
      )}

      {/* 3. Role-Adapted Priority Content + Nearby Shelters */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-2">
          {isVolunteer && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold tracking-tight">
                  {t("todayPickups")}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/my-claims")}
                  className="text-xs font-semibold text-[var(--accent-ink)] hover:underline"
                >
                  See all →
                </button>
              </div>

              {myVolunteerPickups.length === 0 ? (
                <div className="midnight-card p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--ink-soft)]">
                    No active pickups claimed by you yet.
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate("/bundles")}
                    className="font-bold text-[var(--accent-ink)] whitespace-nowrap"
                  >
                    Browse Pickups →
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {myVolunteerPickups.map((bundle, idx) =>
                    renderBundleCard(bundle, idx, idx === 0)
                  )}
                </div>
              )}
            </>
          )}

          {isDonorOrVisitor && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold tracking-tight">My Donations</h2>
                <button
                  type="button"
                  onClick={() => navigate("/bundles")}
                  className="text-xs font-semibold text-[var(--accent-ink)] hover:underline"
                >
                  See all →
                </button>
              </div>

              <div className="space-y-2">
                {myDonations.map((bundle, idx) =>
                  renderBundleCard(bundle, idx, idx === 0)
                )}
              </div>
            </>
          )}

          {isNgoOrAdmin && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold tracking-tight">
                  Open Reports &amp; Needs
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/reports")}
                  className="text-xs font-semibold text-[var(--accent-ink)] hover:underline"
                >
                  See all →
                </button>
              </div>

              <div className="space-y-2">
                {openReports.slice(0, 2).map((rep, idx) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => navigate("/reports")}
                    className={`w-full text-left p-2.5 rounded-[16px] flex items-center justify-between gap-2 ${
                      idx === 0
                        ? "bg-[#111113] dark:bg-[#1F1F23] text-white"
                        : "midnight-card"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold truncate">
                        {rep.approxArea}
                      </div>
                      <div
                        className={`text-[12px] truncate ${
                          idx === 0 ? "text-zinc-400" : "text-[var(--ink-soft)]"
                        }`}
                      >
                        {rep.peopleCount} people · {rep.needs.join(", ")}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${
                        rep.needsMedicalHelp
                          ? "bg-[var(--danger-soft)] text-[#E5484D] dark:text-[#FF6369]"
                          : "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      }`}
                    >
                      {rep.needsMedicalHelp ? "Medical" : "Open"}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Nearby Places List */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight">
              {t("nearbyShelters")}
            </h2>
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
