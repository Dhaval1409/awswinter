import { addDays, endOfDay, format, startOfDay } from "date-fns";
import {
  Clock,
  CloudFog,
  Flame,
  HandHeart,
  MapPin,
  ShieldCheck,
  Snowflake,
  Sprout,
  ThermometerSnowflake,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../components/common/LanguageContext.tsx";
import { useRouter } from "../components/common/RouterContext.tsx";
import { ReliefLeafletMap } from "../components/map/ReliefLeafletMap.tsx";
import { SegmentedControl } from "../components/ui/MidnightUI.tsx";
import {
  AHMEDABAD_CENTER,
  getAlertCoordinates,
  haversineKm,
} from "../lib/geo.ts";
import { reliefApi } from "../services/api.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { AlertLevel, ColdAlert, SageMakerColdRisk } from "../types/index.ts";

const SEVERITY_RANK: Record<AlertLevel, number> = {
  severe: 0,
  warning: 1,
  watch: 2,
};

function formatAlertValidity(alert: ColdAlert, dayIdx: number): string {
  const fromMs = new Date(alert.validFrom).getTime();
  const toMs = new Date(alert.validTo).getTime();
  const hoursSpan = Math.round((toMs - fromMs) / 3600000);
  if (dayIdx === 0) {
    if (hoursSpan >= 24) return "Tonight & Tomorrow";
    return alert.fog ? "Tonight · 2–6 AM" : "Tonight · Until morning";
  }
  return `Active ${format(new Date(alert.validTo), "EEE, h a")}`;
}

export function ColdAlertsPage() {
  const { navigate } = useRouter();
  const { t } = useLanguage();
  const { role, alerts, places, stock, needs, liveWeather, userCoords } =
    useAppStore();

  const [modeTab, setModeTab] = useState<"all" | "farmers" | "ngo">("all");
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [expandedAlerts, setExpandedAlerts] = useState<Record<string, boolean>>({});

  const [simTemp, setSimTemp] = useState(() => liveWeather?.dailyMinC?.[0] ?? 8);
  const [simFog, setSimFog] = useState(() => liveWeather?.fogLikely ?? true);
  const [prediction, setPrediction] = useState<SageMakerColdRisk | null>(null);

  useEffect(() => {
    if (liveWeather) {
      setSimTemp(liveWeather.dailyMinC[0] ?? liveWeather.temperatureC);
      setSimFog(liveWeather.fogLikely);
    }
  }, [liveWeather]);

  const refCoords = userCoords || AHMEDABAD_CENTER;

  const sortedAlerts = useMemo(() => {
    const localCity = liveWeather?.city;
    const isAwayFromAhmedabad =
      Boolean(userCoords) &&
      haversineKm(
        refCoords.lat,
        refCoords.lng,
        AHMEDABAD_CENTER.lat,
        AHMEDABAD_CENTER.lng
      ) > 35;

    const combinedAlerts: ColdAlert[] = [...alerts];
    if (isAwayFromAhmedabad && liveWeather && localCity) {
      const localMin = liveWeather.dailyMinC[0] ?? liveWeather.temperatureC;
      combinedAlerts.unshift({
        id: `local_${localCity.toLowerCase().replace(/\s+/g, "_")}`,
        area: `${localCity} (Your Area)`,
        level: localMin <= 6 ? "severe" : localMin <= 12 || liveWeather.fogLikely ? "warning" : "watch",
        minTempC: localMin,
        fog: liveWeather.fogLikely,
        validFrom: new Date(Date.now() - 3600000).toISOString(),
        validTo: new Date(Date.now() + 18 * 3600000).toISOString(),
        advice: `Live conditions in ${localCity}: ${liveWeather.temperatureC}°C now (min ${localMin}°C, wind ${liveWeather.windKmh} km/h). Locate verified shelters and warm hubs nearest to your coordinates.`,
        audience: "general",
      });
    }

    return combinedAlerts
      .filter((a) => {
        if (modeTab === "farmers") {
          return a.audience === "farmers" || a.fog || a.minTempC <= 8;
        }
        if (modeTab === "ngo") {
          return a.audience === "ngo";
        }
        return true;
      })
      .map((alert) => {
        const isLocalSynthetic = alert.id.startsWith("local_");
        const coords = isLocalSynthetic ? refCoords : getAlertCoordinates(alert.area);
        const distanceKm = isLocalSynthetic
          ? 0
          : haversineKm(refCoords.lat, refCoords.lng, coords.lat, coords.lng);
        return {
          alert,
          distanceKm,
          nearYou: distanceKm <= 25,
        };
      })
      .sort((a, b) => {
        const sevDiff =
          SEVERITY_RANK[a.alert.level] - SEVERITY_RANK[b.alert.level];
        if (sevDiff !== 0) return sevDiff;
        return a.distanceKm - b.distanceKm;
      });
  }, [alerts, modeTab, refCoords, userCoords, liveWeather]);

  const dayPills = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 5 }, (_, idx) => {
      const date = addDays(base, idx);
      const dayStart = startOfDay(date).getTime();
      const dayEnd = endOfDay(date).getTime();

      const dayAlerts = sortedAlerts.filter(({ alert }) => {
        const fromMs = new Date(alert.validFrom).getTime();
        const toMs = new Date(alert.validTo).getTime();
        return fromMs <= dayEnd && toMs >= dayStart;
      });

      const liveHigh = liveWeather?.dailyMaxC?.[idx] ?? 25 + Math.min(idx, 3);
      const liveLow = liveWeather?.dailyMinC?.[idx] ?? 8 + idx;
      const lowTempC =
        dayAlerts.length > 0
          ? Math.min(liveLow, ...dayAlerts.map((d) => d.alert.minTempC))
          : liveLow;

      return {
        idx,
        dateLabel: format(date, "EEE, d MMM"),
        dow: format(date, "EEE"),
        dayNum: format(date, "d"),
        highTempC: liveHigh,
        lowTempC,
        hasAlert: dayAlerts.length > 0,
        alerts: dayAlerts,
      };
    });
  }, [sortedAlerts, liveWeather]);

  const activeDay = dayPills[selectedDayIdx] || dayPills[0];
  const visibleAlerts = activeDay ? activeDay.alerts : sortedAlerts;

  const communityCenters = useMemo(
    () =>
      places.filter(
        (p) =>
          p.verified &&
          (p.type === "community_center" || p.hasBonfireOrWarmSpace)
      ),
    [places]
  );

  const totalBlanketsNeeded = useMemo(
    () =>
      needs
        .filter((n) => n.category === "blanket")
        .reduce(
          (s, n) => s + Math.max(0, n.quantityNeeded - n.quantityFulfilled),
          0
        ),
    [needs]
  );

  const totalBlanketsInStock = useMemo(
    () =>
      stock
        .filter((s) => s.category === "blanket")
        .reduce((sum, s) => sum + s.quantity, 0),
    [stock]
  );

  const runRiskCheck = async () => {
    const res = await reliefApi.predictColdRisk(
      liveWeather?.city || "Your Area",
      simTemp,
      simFog,
      role
    );
    setPrediction(res);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight">
            {t("coldAlertsTitle")}
          </h1>
          {liveWeather && (
            <p className="text-[11.5px] text-[var(--ink-soft)] tabular-nums">
              {liveWeather.city} now:{" "}
              <strong className="text-[var(--ink)] font-bold">
                {liveWeather.temperatureC}°C
              </strong>{" "}
              (feels {liveWeather.feelsLikeC}°C) · Wind {liveWeather.windKmh} km/h · Visibility{" "}
              {liveWeather.visibilityKm} km
            </p>
          )}
        </div>

        <SegmentedControl
          layoutId="alerts-mode-tabs"
          value={modeTab}
          onChange={(v) => {
            setModeTab(v);
            setSelectedDayIdx(0);
          }}
          options={[
            { value: "all", label: "All Alerts" },
            { value: "farmers", label: "Farmers" },
            { value: "ngo", label: "Shelters" },
          ]}
        />
      </div>

      {/* Compact Day Strip with H/L and amber highlight ONLY when an alert exists that day */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {dayPills.map((d) => {
          const active = d.idx === (activeDay?.idx ?? 0);
          return (
            <button
              key={d.dateLabel}
              type="button"
              onClick={() => setSelectedDayIdx(d.idx)}
              className={`min-w-[56px] h-[58px] px-2 rounded-[14px] border flex flex-col items-center justify-center gap-0.5 transition-all shrink-0 ${
                active
                  ? "bg-[#111113] dark:bg-white text-white dark:text-zinc-950 border-transparent shadow-sm"
                  : "bg-[var(--surface)] text-[var(--ink)] border-[var(--line)]"
              }`}
            >
              <span
                className={`text-[10px] font-medium leading-none ${
                  active ? "opacity-75" : "text-[var(--ink-soft)]"
                }`}
              >
                {d.dow}
              </span>
              <span className="text-sm font-bold tabular-nums leading-tight">
                {d.dayNum}
              </span>
              <span
                className={`text-[10.5px] font-bold tabular-nums leading-none ${
                  d.hasAlert
                    ? active
                      ? "text-[var(--accent)]"
                      : "text-[var(--accent-ink)]"
                    : active
                    ? "opacity-75"
                    : "text-[var(--ink-soft)]"
                }`}
              >
                {d.highTempC}/{d.lowTempC}°
              </span>
            </button>
          );
        })}
      </div>

      {/* Filtered Alert Cards sorted by Severity then Proximity */}
      <div className="space-y-2">
        {visibleAlerts.length === 0 ? (
          <div className="midnight-card p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[14px] font-semibold">
                No cold alerts for {activeDay?.dateLabel}
              </div>
              <p className="text-[12px] text-[var(--ink-soft)] tabular-nums">
                Forecast H/L {activeDay?.highTempC}° / {activeDay?.lowTempC}°C · Normal shelter hours apply.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDayIdx(0)}
              className="px-3 h-8 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold shrink-0"
            >
              Today
            </button>
          </div>
        ) : (
          visibleAlerts.map(({ alert, nearYou }, idx) => {
            const isTop = idx === 0;
            const expanded = Boolean(expandedAlerts[alert.id]);
            const showActionCtas =
              alert.level === "severe" || alert.level === "warning";

            return (
              <div
                key={alert.id}
                className={`midnight-card p-3 space-y-1.5 ${
                  isTop && alert.level === "severe"
                    ? "border-[#E5484D]/45 bg-[var(--danger-soft)]/40"
                    : isTop && alert.level === "warning"
                    ? "border-[var(--accent)]/45 bg-[var(--accent-soft)]/40"
                    : ""
                }`}
              >
                {/* Row 1: Severity Badge + Near you + Min Temp + Fog */}
                <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold uppercase ${
                        alert.level === "severe"
                          ? "bg-[var(--danger-soft)] text-[#E5484D] dark:text-[#FF6369]"
                          : alert.level === "warning"
                          ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                          : "bg-[var(--surface-subtle)] text-[var(--ink-soft)]"
                      }`}
                    >
                      <Snowflake className="w-3 h-3" strokeWidth={1.75} />
                      {alert.level}
                    </span>
                    {nearYou && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--ink)] font-semibold">
                        Near you
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 font-bold tabular-nums text-[var(--ink)]">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <ThermometerSnowflake className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {alert.minTempC}°C min
                    </span>
                    {alert.fog && (
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-soft)] whitespace-nowrap">
                        <CloudFog className="w-3.5 h-3.5" />
                        Fog
                      </span>
                    )}
                  </div>
                </div>

                {/* Row 2: Title + Validity Window */}
                <div className="space-y-0.5">
                  <h2 className="text-[15px] font-semibold leading-snug line-clamp-2">
                    {alert.area}
                  </h2>
                  <div className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--ink-soft)]">
                    <Clock className="w-3 h-3" strokeWidth={1.75} />
                    {formatAlertValidity(alert, selectedDayIdx)}
                  </div>
                </div>

                {/* Row 3: 2-line Clamped Advice + More toggle */}
                <div className="text-[13px] text-[var(--ink-soft)] leading-[1.4]">
                  <p className={expanded ? "" : "line-clamp-2"}>{alert.advice}</p>
                  {alert.advice.length > 85 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAlerts((prev) => ({
                          ...prev,
                          [alert.id]: !prev[alert.id],
                        }))
                      }
                      className="text-[11.5px] font-semibold text-[var(--accent-ink)] mt-0.5"
                    >
                      {expanded ? "Less" : "More"}
                    </button>
                  )}
                </div>

                {/* Row 4: Actionable CTAs on Severe / Warning alerts */}
                {showActionCtas && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate("/map")}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-[11.5px] font-semibold"
                    >
                      <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />
                      View shelters
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/donate")}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] text-[11.5px] font-semibold"
                    >
                      <HandHeart className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Donate blankets
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Farmers Night Shift Warmth Map when Farmers tab active */}
      {modeTab === "farmers" && (
        <section className="midnight-card p-3 bg-[var(--accent-soft)]/45 border-[var(--accent)]/30 space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            <div className="lg:col-span-6 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-ink)]">
                <Sprout className="w-4 h-4" strokeWidth={1.75} />
                Farmers &amp; Night Irrigation Warmth Centres
              </div>
              <div className="space-y-1.5">
                {communityCenters.map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 bg-[var(--surface)] border border-[var(--line)] rounded-xl flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold flex items-center gap-1.5 truncate">
                        <Flame className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                        <span className="truncate">{c.name}</span>
                      </div>
                      <div className="text-[11.5px] text-[var(--ink-soft)] truncate">
                        {c.area} · {c.hours}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/places/${c.id}`)}
                      className="text-xs font-bold text-[var(--accent-ink)] whitespace-nowrap shrink-0"
                    >
                      View →
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <ReliefLeafletMap
                places={communityCenters}
                center={{ lat: 23.03, lng: 72.49 }}
                zoom={11}
                heightClass="h-64"
                onViewPlaceDetails={(id) => navigate(`/places/${id}`)}
              />
            </div>
          </div>
        </section>
      )}

      {/* Blanket Readiness + Cold Risk Estimator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-6 midnight-card p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[14px] font-bold">
            <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
            Shelter Blanket Readiness Tonight
          </div>
          <div className="grid grid-cols-2 gap-3 py-2 border-y border-[var(--line)]">
            <div>
              <div className="text-[11px] text-[var(--ink-soft)]">Needed</div>
              <div className="text-xl font-bold text-[#E5484D] dark:text-[#FF6369] tabular-nums">
                {totalBlanketsNeeded}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-soft)]">In Hubs</div>
              <div className="text-xl font-bold text-[#16A34A] dark:text-[#4ADE80] tabular-nums">
                {totalBlanketsInStock}
              </div>
            </div>
          </div>
          <p className="text-[12px] text-[var(--ink-soft)] leading-snug">
            {totalBlanketsInStock >= totalBlanketsNeeded
              ? "Hubs hold enough blankets to cover open requests—volunteers just need to deliver them."
              : "More blankets needed tonight near hospital gates and stations."}
          </p>
        </div>

        <div className="lg:col-span-6 midnight-card p-3 space-y-2.5">
          <h3 className="text-[14px] font-bold">Cold Risk Estimator</h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--ink-soft)] font-semibold">
                Night Temp (°C)
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={simTemp}
                onChange={(e) => setSimTemp(Number(e.target.value))}
                className="w-full px-3 h-10 border border-[var(--line)] rounded-xl bg-[var(--bg)] tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--ink-soft)] font-semibold">
                Fog
              </label>
              <select
                value={simFog ? "yes" : "no"}
                onChange={(e) => setSimFog(e.target.value === "yes")}
                className="w-full px-3 h-10 border border-[var(--line)] rounded-xl bg-[var(--bg)]"
              >
                <option value="yes">Dense Fog</option>
                <option value="no">Clear Sky</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={runRiskCheck}
            className="px-4 h-10 text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full"
          >
            Calculate Risk
          </button>

          {prediction && (
            <div className="p-2.5 bg-[var(--surface-subtle)] rounded-xl text-xs space-y-0.5 tabular-nums">
              <div className="flex items-center justify-between font-bold">
                <span>Risk Index: {prediction.hypothermiaRiskIndex}/100</span>
                <span className="text-[var(--accent-ink)]">{prediction.riskTier}</span>
              </div>
              <div className="text-[var(--ink-soft)] text-[11.5px]">
                Suggested: {prediction.recommendedBlanketsPer100} blankets / 100 people
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
