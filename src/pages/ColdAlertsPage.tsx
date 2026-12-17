import { addDays, format } from "date-fns";
import {
  CloudFog,
  Flame,
  ShieldCheck,
  Snowflake,
  Sprout,
  ThermometerSnowflake,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "../components/common/RouterContext.tsx";
import { ReliefLeafletMap } from "../components/map/ReliefLeafletMap.tsx";
import { SegmentedControl } from "../components/ui/MidnightUI.tsx";
import { reliefApi } from "../services/api.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { SageMakerColdRisk } from "../types/index.ts";

export function ColdAlertsPage() {
  const { navigate } = useRouter();
  const { role, alerts, places, stock, needs } = useAppStore();

  const [modeTab, setModeTab] = useState<"all" | "farmers" | "ngo">("all");
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [expandedAlerts, setExpandedAlerts] = useState<Record<string, boolean>>({});

  const [simTemp, setSimTemp] = useState(6);
  const [simFog, setSimFog] = useState(true);
  const [prediction, setPrediction] = useState<SageMakerColdRisk | null>(null);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (modeTab === "farmers") {
        return a.audience === "farmers" || a.fog || a.minTempC <= 8;
      }
      if (modeTab === "ngo") {
        return a.audience === "ngo";
      }
      return true;
    });
  }, [alerts, modeTab]);

  const dayPills = useMemo(() => {
    const base = new Date();
    const list = filteredAlerts.length > 0 ? filteredAlerts : alerts;
    return list.slice(0, 5).map((alert, idx) => {
      const date = addDays(base, idx);
      return {
        idx,
        dow: format(date, "EEE"),
        dayNum: format(date, "d"),
        alert,
      };
    });
  }, [filteredAlerts, alerts]);

  const activeDay = dayPills[selectedDayIdx] || dayPills[0];

  // Put selected alert first, then other visible alerts so >= 2 alerts appear on first screen
  const visibleAlerts = useMemo(() => {
    if (!activeDay) return filteredAlerts;
    const rest = filteredAlerts.filter((a) => a.id !== activeDay.alert.id);
    return [activeDay.alert, ...rest];
  }, [activeDay, filteredAlerts]);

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
      "Ahmedabad & Sanand",
      simTemp,
      simFog,
      role
    );
    setPrediction(res);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <h1 className="text-[22px] font-bold tracking-tight">
          Cold &amp; Fog Alerts
        </h1>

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

      {/* Compact Day Strip (46w x 56h) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {dayPills.map((d) => {
          const active = d.idx === (activeDay?.idx ?? 0);
          return (
            <button
              key={d.alert.id + d.idx}
              type="button"
              onClick={() => setSelectedDayIdx(d.idx)}
              className={`w-[50px] h-[56px] px-1.5 rounded-[14px] border flex flex-col items-center justify-center gap-0.5 transition-all shrink-0 ${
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
                className={`text-[11px] font-mono font-semibold tabular-nums leading-none ${
                  active ? "text-[var(--accent)]" : "text-[var(--accent-ink)]"
                }`}
              >
                {d.alert.minTempC}°C
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact Alert Cards (>= 2 visible above fold) */}
      <div className="space-y-2">
        {visibleAlerts.map((alert, idx) => {
          const isSelected = idx === 0;
          const expanded = Boolean(expandedAlerts[alert.id]);
          return (
            <div
              key={alert.id}
              className={`midnight-card p-3 space-y-1.5 ${
                isSelected && alert.level === "severe"
                  ? "border-[#E5484D]/45 bg-[var(--danger-soft)]/45"
                  : isSelected && alert.level === "warning"
                  ? "border-[var(--accent)]/45 bg-[var(--accent-soft)]/45"
                  : ""
              }`}
            >
              {/* Row 1: Inline Level Badge + Min Temp + Fog */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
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

                <div className="flex items-center gap-2 font-mono font-semibold tabular-nums text-[var(--ink)]">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <ThermometerSnowflake className="w-3.5 h-3.5 text-[var(--accent)]" />
                    {alert.minTempC}°C min
                  </span>
                  {alert.fog && (
                    <span className="inline-flex items-center gap-1 font-sans text-[var(--ink-soft)] whitespace-nowrap">
                      <CloudFog className="w-3.5 h-3.5" />
                      Dense fog
                    </span>
                  )}
                </div>
              </div>

              {/* Row 2: Title 15/600 */}
              <h2 className="text-[15px] font-semibold leading-snug line-clamp-2">
                {alert.area}
              </h2>

              {/* Row 3: 2-line Clamped Description + More toggle */}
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
            </div>
          );
        })}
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
