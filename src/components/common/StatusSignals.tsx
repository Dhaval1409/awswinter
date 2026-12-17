import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  BedDouble,
  Clock,
  Info,
} from "lucide-react";
import { Place, PlaceType, Priority } from "../../types/index.ts";

export function PlaceTypeText({ type }: { type: PlaceType }) {
  const labels: Record<PlaceType, string> = {
    shelter: "Night Shelter",
    ngo: "NGO Hub",
    collection_point: "Drop-Off Hub",
    hospital: "Hospital Outreach",
    community_center: "Warmth Centre",
  };
  return <span>{labels[type]}</span>;
}

export function VerifiedLabel({ verified }: { verified: boolean }) {
  if (verified) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80] whitespace-nowrap">
        <BadgeCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
        Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-ink)] whitespace-nowrap">
      <Clock className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      Pending
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: Priority }) {
  if (priority === "urgent") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--danger-soft)] text-[11px] font-semibold text-[#E5484D] dark:text-[#FF6369] whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
        Urgent
      </span>
    );
  }
  if (priority === "high") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[11px] font-semibold text-[var(--accent-ink)] whitespace-nowrap">
        <ArrowUpRight className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
        High
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[11px] font-medium text-[var(--ink-soft)] whitespace-nowrap">
      <Info className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      Normal
    </span>
  );
}

export function BedsSummary({ place }: { place: Place }) {
  if (place.bedsTotal === undefined) return null;
  const avail = place.bedsAvailable ?? 0;
  const isFull = avail <= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11.5px] font-semibold tabular-nums whitespace-nowrap ${
        isFull
          ? "text-[var(--ink-soft)]"
          : avail <= 5
          ? "text-[var(--accent-ink)]"
          : "text-[#16A34A] dark:text-[#4ADE80]"
      }`}
    >
      <BedDouble className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {isFull ? `Full 0/${place.bedsTotal}` : `Beds ${avail}/${place.bedsTotal}`}
    </span>
  );
}

export function ProgressBar({
  fulfilled,
  needed,
}: {
  fulfilled: number;
  needed: number;
}) {
  const pct = needed > 0 ? Math.min(100, Math.round((fulfilled / needed) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-soft)] tabular-nums">
        <span>
          <strong className="font-semibold text-[var(--ink)]">{fulfilled}</strong>/{needed} fulfilled
        </span>
        <span className="font-mono">{pct}%</span>
      </div>
      <div className="h-1.5 w-full bg-[var(--surface-subtle)] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            pct >= 100
              ? "bg-[#16A34A] dark:bg-[#4ADE80]"
              : "bg-[var(--accent)]"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
