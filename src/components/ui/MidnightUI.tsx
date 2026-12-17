import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BedDouble,
  Car,
  ChevronRight,
  Flame,
  HeartHandshake,
  Hospital,
  Navigation,
  PackageOpen,
  X,
} from "lucide-react";
import React from "react";
import {
  formatDistance,
  formatShortHours,
  formatShortPlaceName,
  isPlaceOpenNow,
} from "../../lib/geo.ts";
import { Place, PlaceType, ReportStatus } from "../../types/index.ts";
import { BedsSummary } from "../common/StatusSignals.tsx";

const PLACE_TYPE_DOT_COLOR: Record<PlaceType, string> = {
  shelter: "#E5484D",
  hospital: "#E5484D",
  ngo: "#3B82F6",
  collection_point: "#16A34A",
  community_center: "#F59E0B",
};

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-lg bg-[#111113] dark:bg-white flex items-center justify-center shrink-0 border border-black/10 dark:border-white/15"
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4 9.5C4 7.01472 6.01472 5 8.5 5H15.5C17.9853 5 20 7.01472 20 9.5V16.5C20 17.8807 18.8807 19 17.5 19H6.5C5.11929 19 4 17.8807 4 16.5V9.5Z"
          stroke="#F59E0B"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M4 12.5H20"
          stroke="#F59E0B"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M12 8.2C12 8.2 14.3 9.7 14.3 11.4C14.3 12.4 13.4 13.1 12.5 13.1C12.1 13.1 12 12.8 12 12.8C12 12.8 11.9 13.1 11.5 13.1C10.6 13.1 9.7 12.4 9.7 11.4C9.7 9.7 12 8.2 12 8.2Z"
          fill="#F59E0B"
        />
      </svg>
    </div>
  );
}

export function HeroWavePattern() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.06]"
      preserveAspectRatio="none"
      viewBox="0 0 800 400"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M-60 90 C 120 20, 260 180, 440 110 C 620 40, 720 170, 880 90"
        stroke="white"
        strokeWidth="1.5"
      />
      <path
        d="M-60 185 C 140 115, 290 270, 480 195 C 650 130, 740 265, 880 180"
        stroke="#F59E0B"
        strokeWidth="1.5"
      />
      <path
        d="M-60 285 C 180 225, 340 345, 550 275 C 710 220, 790 325, 880 265"
        stroke="white"
        strokeWidth="1.25"
      />
    </svg>
  );
}

export function PlaceTypeIcon({
  type,
  className = "w-[18px] h-[18px]",
}: {
  type: PlaceType;
  className?: string;
}) {
  if (type === "shelter") return <BedDouble className={className} strokeWidth={1.75} />;
  if (type === "ngo") return <HeartHandshake className={className} strokeWidth={1.75} />;
  if (type === "collection_point")
    return <PackageOpen className={className} strokeWidth={1.75} />;
  if (type === "hospital") return <Hospital className={className} strokeWidth={1.75} />;
  return <Flame className={className} strokeWidth={1.75} />;
}

export function PlaceRow({
  place,
  distanceKm,
  selected = false,
  subtitleNote,
  onSelect,
  onOpen,
}: {
  place: Place;
  distanceKm: number;
  selected?: boolean;
  subtitleNote?: string;
  onSelect?: () => void;
  onOpen: () => void;
}) {
  const openNow = isPlaceOpenNow(place);
  const shortName = formatShortPlaceName(place.name);
  const shortHours = formatShortHours(place);
  const dotColor = PLACE_TYPE_DOT_COLOR[place.type];

  return (
    <div
      data-place-id={place.id}
      onClick={onSelect ?? onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          (onSelect ?? onOpen)();
        }
      }}
      className={`rounded-[16px] border p-2.5 cursor-pointer transition-colors flex items-center gap-2.5 ${
        selected
          ? "bg-[var(--accent-soft)]/70 border-[var(--accent)] ring-1 ring-[var(--accent)]/40"
          : "bg-[var(--surface)] border-[var(--line)] hover:border-zinc-400 dark:hover:border-zinc-600"
      }`}
    >
      <div className="relative w-9 h-9 rounded-xl bg-[var(--surface-subtle)] text-[var(--ink)] flex items-center justify-center shrink-0">
        <PlaceTypeIcon type={place.type} className="w-[18px] h-[18px]" />
        <span
          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[var(--surface)]"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
      </div>

      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="text-[14.5px] font-semibold text-[var(--ink)] leading-snug truncate">
          {shortName}
        </div>

        <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--ink-soft)] leading-tight overflow-hidden">
          <span
            className={`font-semibold whitespace-nowrap shrink-0 ${
              openNow
                ? "text-[#16A34A] dark:text-[#4ADE80]"
                : "text-[var(--ink-soft)]"
            }`}
          >
            {openNow ? "Open now" : "Closed"}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums font-bold text-[var(--ink)] whitespace-nowrap shrink-0">
            {formatDistance(distanceKm)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{place.area}</span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11.5px] leading-tight pt-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[var(--ink-soft)] whitespace-nowrap truncate">
              {shortHours}
            </span>
            <BedsSummary place={place} />
            {place.transportAvailable && (
              <span className="hidden sm:inline-flex items-center gap-0.5 text-[var(--ink-soft)] whitespace-nowrap">
                <Car className="w-3 h-3" strokeWidth={1.75} />
                Van
              </span>
            )}
          </div>

          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3 h-3" strokeWidth={1.75} />
            Directions
          </a>
        </div>

        {subtitleNote && (
          <div className="text-[11px] text-[var(--ink-soft)] truncate pt-0.5">
            {subtitleNote}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        aria-label={`Open ${shortName}`}
        className="hit-44 w-8 h-8 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shrink-0 hover:opacity-90"
      >
        <ChevronRight className="w-4 h-4" strokeWidth={2} />
      </button>
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId = "segmented-pill",
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (val: T) => void;
  layoutId?: string;
}) {
  return (
    <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--line)] overflow-x-auto max-w-full no-scrollbar">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative px-3 h-8 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 z-10 ${
              active
                ? "text-white dark:text-zinc-950"
                : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 440, damping: 34 }}
                className="absolute inset-0 rounded-full bg-[#111113] dark:bg-white -z-10"
              />
            )}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-3 h-[30px] rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 border active:scale-[0.98] ${
        active
          ? "bg-[#111113] text-white border-[#111113] dark:bg-white dark:text-zinc-950 dark:border-white"
          : "bg-[var(--surface)] text-[var(--ink)] border-[var(--line)] hover:border-zinc-400 dark:hover:border-zinc-600"
      }`}
    >
      {children}
    </button>
  );
}

export function FeatureCard({
  variant = "light",
  title,
  metric,
  subtitle,
  icon,
  onClick,
}: {
  variant?: "dark" | "light" | "amber";
  title: string;
  metric: string | number;
  subtitle: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  const containerClass =
    variant === "dark"
      ? "bg-[#111113] dark:bg-[#1F1F23] text-white border-transparent"
      : variant === "amber"
      ? "bg-[#FEF3C7] dark:bg-[#3A2C0B] text-[#0E0E10] dark:text-[#F5F5F7] border-[#FDE68A] dark:border-amber-900/50"
      : "bg-[var(--surface)] text-[var(--ink)] border-[var(--line)] shadow-[var(--shadow-soft)]";

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`relative overflow-hidden text-left rounded-[16px] border p-3 flex items-center justify-between gap-3 transition-transform ${containerClass}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
            variant === "dark"
              ? "bg-white/10 text-amber-400"
              : variant === "amber"
              ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
              : "bg-[var(--surface-subtle)] text-[var(--ink)]"
          }`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xl font-bold tracking-tight tabular-nums leading-none">
            {metric}
          </div>
          <div className="text-xs font-semibold truncate mt-0.5">{title}</div>
          <div
            className={`text-[11px] truncate ${
              variant === "dark" ? "text-zinc-400" : "text-[var(--ink-soft)]"
            }`}
          >
            {subtitle}
          </div>
        </div>
      </div>
      <ArrowRight className="w-4 h-4 opacity-70 shrink-0" strokeWidth={1.75} />
    </motion.button>
  );
}

export function ProgressRing({
  available,
  total,
  size = 44,
}: {
  available: number;
  total: number;
  size?: number;
}) {
  const pct = total > 0 ? Math.min(1, Math.max(0, available / total)) : 0;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - pct);

  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center shrink-0"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#F59E0B"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none tabular-nums">
        <span className="text-xs font-bold">{available}</span>
        <span className="text-[9px] opacity-70">/{total}</span>
      </div>
    </div>
  );
}

export function StatusStepper({ status }: { status: ReportStatus }) {
  const steps: { id: ReportStatus; label: string }[] = [
    { id: "open", label: "Open" },
    { id: "accepted", label: "Accepted" },
    { id: "help_on_the_way", label: "On way" },
    { id: "resolved", label: "Resolved" },
  ];
  const activeIdx = steps.findIndex((s) => s.id === status);

  return (
    <div className="w-full pt-0.5">
      <div className="flex items-center justify-between gap-1">
        {steps.map((st, idx) => {
          const done = idx <= activeIdx;
          const isResolved = status === "resolved" && idx === activeIdx;
          return (
            <React.Fragment key={st.id}>
              <div className="flex flex-col items-center gap-0.5 min-w-0">
                <div
                  className={`w-2.5 h-2.5 rounded-full border-2 transition-colors ${
                    isResolved
                      ? "bg-[#16A34A] border-[#16A34A]"
                      : done
                      ? "bg-[var(--accent)] border-[var(--accent)]"
                      : "bg-[var(--surface)] border-[var(--line)]"
                  }`}
                />
                <span
                  className={`text-[10px] font-medium truncate ${
                    done ? "text-[var(--ink)] font-semibold" : "text-[var(--ink-soft)]"
                  }`}
                >
                  {st.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`flex-1 h-0.5 -mt-3.5 rounded-full ${
                    idx < activeIdx
                      ? isResolved
                        ? "bg-[#16A34A]"
                        : "bg-[var(--accent)]"
                      : "bg-[var(--line)]"
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />
          <motion.div
            initial={{ y: "100%", opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.9 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 400) onClose();
            }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative z-10 w-full sm:max-w-md bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-t-[20px] sm:rounded-[20px] shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden"
          >
            <div className="pt-2.5 pb-0.5 flex justify-center sm:hidden">
              <div className="w-9 h-1 rounded-full bg-[var(--line)]" />
            </div>
            <div className="px-4 py-2.5 border-b border-[var(--line)] flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-bold tracking-tight">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="hit-44 w-8 h-8 rounded-full flex items-center justify-center bg-[var(--surface-subtle)] text-[var(--ink)] hover:opacity-80"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-3.5 overflow-y-auto pb-[max(16px,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  onCta,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  ctaLabel?: string;
  onCta?: () => void;
}) {
  return (
    <div className="midnight-card p-6 text-center flex flex-col items-center justify-center space-y-2">
      <div className="w-10 h-10 rounded-xl bg-[var(--surface-subtle)] text-[var(--ink-soft)] flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-[15px] font-semibold text-[var(--ink)]">{title}</h3>
      <p className="text-xs text-[var(--ink-soft)] max-w-sm leading-snug">
        {description}
      </p>
      {ctaLabel && onCta && (
        <button
          type="button"
          onClick={onCta}
          className="mt-1 px-5 min-h-[40px] rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          {ctaLabel}
        </button>
      )}
    </div>
  );
}
