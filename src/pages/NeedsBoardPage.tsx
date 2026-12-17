import { HandHeart, Shirt } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "../components/common/RouterContext.tsx";
import {
  PriorityLabel,
  ProgressBar,
} from "../components/common/StatusSignals.tsx";
import { EmptyState, SegmentedControl } from "../components/ui/MidnightUI.tsx";
import { AHMEDABAD_CENTER, formatDistance, haversineKm } from "../lib/geo.ts";
import { formatRelativeTime } from "../lib/time.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { AgeGroup, ItemCategory, Priority } from "../types/index.ts";

const PRIORITY_RANK: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
};

export function NeedsBoardPage() {
  const { navigate } = useRouter();
  const { needs, places, userCoords } = useAppStore();

  const [priorityFilter, setPriorityFilter] = useState<Priority | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | "all">("all");
  const [ageFilter, setAgeFilter] = useState<AgeGroup | "all">("all");
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"urgent" | "newest" | "nearest">("urgent");

  const refCoords = userCoords || AHMEDABAD_CENTER;

  const areas = useMemo(
    () => Array.from(new Set(places.filter((p) => p.verified).map((p) => p.area))),
    [places]
  );

  const filtered = useMemo(() => {
    const items = needs
      .filter((n) => n.quantityFulfilled < n.quantityNeeded)
      .map((need) => {
        const place = places.find((p) => p.id === need.placeId);
        const distanceKm = place
          ? haversineKm(refCoords.lat, refCoords.lng, place.lat, place.lng)
          : 999;
        return { need, place, distanceKm };
      })
      .filter(({ need, place }) => {
        if (!place || !place.verified) return false;
        if (priorityFilter !== "all" && need.priority !== priorityFilter) return false;
        if (categoryFilter !== "all" && need.category !== categoryFilter) return false;
        if (ageFilter !== "all" && need.ageGroup !== ageFilter) return false;
        if (areaFilter !== "all" && place.area !== areaFilter) return false;
        return true;
      });

    items.sort((a, b) => {
      if (sortBy === "urgent") {
        const diff = PRIORITY_RANK[a.need.priority] - PRIORITY_RANK[b.need.priority];
        if (diff !== 0) return diff;
      }
      if (sortBy === "nearest") {
        return a.distanceKm - b.distanceKm;
      }
      return (
        new Date(b.need.createdAt).getTime() - new Date(a.need.createdAt).getTime()
      );
    });

    return items;
  }, [
    needs,
    places,
    refCoords,
    priorityFilter,
    categoryFilter,
    ageFilter,
    areaFilter,
    sortBy,
  ]);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-tight">Urgent Needs</h1>
        <button
          type="button"
          onClick={() => navigate("/donate")}
          className="inline-flex items-center justify-center gap-1.5 px-4 h-10 text-xs font-bold text-zinc-950 bg-[var(--accent)] hover:opacity-90 rounded-full transition-opacity whitespace-nowrap shrink-0"
        >
          <HandHeart className="w-4 h-4" strokeWidth={1.75} />
          Donate
        </button>
      </div>

      {/* Segmented Control + Compact Dropdowns */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <SegmentedControl
          layoutId="needs-priority-tabs"
          value={priorityFilter}
          onChange={setPriorityFilter}
          options={[
            { value: "all", label: "All" },
            { value: "urgent", label: "Urgent" },
            { value: "high", label: "High" },
            { value: "normal", label: "Normal" },
          ]}
        />

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ItemCategory | "all")}
            aria-label="Filter by category"
            className="px-2.5 h-9 text-xs font-medium border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)] shrink-0"
          >
            <option value="all">All Items</option>
            <option value="blanket">Blanket</option>
            <option value="jacket">Jacket</option>
            <option value="sweater">Sweater</option>
            <option value="socks">Socks</option>
            <option value="shawl">Shawl</option>
          </select>

          <select
            value={ageFilter}
            onChange={(e) => setAgeFilter(e.target.value as AgeGroup | "all")}
            aria-label="Filter by age group"
            className="px-2.5 h-9 text-xs font-medium border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)] shrink-0"
          >
            <option value="all">All Ages</option>
            <option value="kids">Kids</option>
            <option value="adult">Adult</option>
            <option value="any">Any</option>
          </select>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            aria-label="Filter by area"
            className="px-2.5 h-9 text-xs font-medium border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)] shrink-0"
          >
            <option value="all">All Areas</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "urgent" | "newest" | "nearest")}
            aria-label="Sort needs"
            className="px-2.5 h-9 text-xs font-medium border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)] shrink-0"
          >
            <option value="urgent">Urgent First</option>
            <option value="nearest">Nearest</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      {/* Compact Needs Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Shirt className="w-5 h-5" strokeWidth={1.75} />}
          title="No matching needs"
          description="Try selecting All priorities or clearing your category filter."
          ctaLabel="Show All Needs"
          onCta={() => {
            setPriorityFilter("all");
            setCategoryFilter("all");
            setAgeFilter("all");
            setAreaFilter("all");
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filtered.map(({ need, place, distanceKm }) => {
            const remaining = need.quantityNeeded - need.quantityFulfilled;
            const isUrgent = need.priority === "urgent";
            return (
              <div
                key={need.id}
                className={`midnight-card p-3 flex flex-col justify-between space-y-2.5 ${
                  isUrgent ? "border-[#E5484D]/40" : ""
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <PriorityLabel priority={need.priority} />
                    <span className="font-mono text-[11.5px] text-[var(--ink-soft)] tabular-nums whitespace-nowrap">
                      {formatDistance(distanceKm)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isUrgent
                          ? "bg-[var(--danger-soft)] text-[#E5484D] dark:text-[#FF6369]"
                          : "bg-[var(--surface-subtle)] text-[var(--ink)]"
                      }`}
                    >
                      <Shirt className="w-[18px] h-[18px]" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[15px] font-semibold capitalize leading-snug truncate">
                        {remaining} {need.category}
                        {remaining > 1 ? "s" : ""} needed
                      </h2>
                      <button
                        type="button"
                        onClick={() => navigate(`/places/${place!.id}`)}
                        className="text-[12px] font-medium text-[var(--ink-soft)] hover:text-[var(--accent-ink)] text-left truncate block max-w-full"
                      >
                        {place!.name} · {place!.area}
                      </button>
                    </div>
                  </div>

                  <ProgressBar
                    fulfilled={need.quantityFulfilled}
                    needed={need.quantityNeeded}
                  />

                  {need.note && (
                    <p className="text-[12px] text-[var(--ink-soft)] line-clamp-2 leading-snug">
                      {need.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[var(--ink-soft)] truncate">
                    <span className="capitalize font-medium">{need.ageGroup}</span> ·{" "}
                    {formatRelativeTime(need.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/donate?needId=${need.id}&category=${need.category}&age=${need.ageGroup}`
                      )
                    }
                    className="hit-44 px-4 h-9 rounded-full text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    I Can Help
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
