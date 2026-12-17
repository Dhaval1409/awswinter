import { BedDouble, CheckCircle2, Lock, PackageOpen, Plus, Trash2 } from "lucide-react";
import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BedsSummary,
  PriorityLabel,
  ProgressBar,
} from "../components/common/StatusSignals.tsx";
import { EmptyState, ProgressRing } from "../components/ui/MidnightUI.tsx";
import { useAppStore } from "../store/useAppStore.ts";
import { AgeGroup, ItemCategory, Priority } from "../types/index.ts";

export function NgoDashboardPage() {
  const {
    role,
    setRole,
    places,
    needs,
    bundles,
    upsertNeed,
    deleteNeed,
    updateBeds,
  } = useAppStore();

  const ngoPlaces = useMemo(
    () =>
      places.filter(
        (p) =>
          p.verified &&
          (p.type === "shelter" ||
            p.type === "ngo" ||
            p.type === "community_center")
      ),
    [places]
  );

  const [selectedPlaceId, setSelectedPlaceId] = useState("p5");
  const activePlace =
    places.find((p) => p.id === selectedPlaceId) || ngoPlaces[0];

  const [category, setCategory] = useState<ItemCategory>("blanket");
  const [ageGroup, setAgeGroup] = useState<AgeGroup>("any");
  const [quantityNeeded, setQuantityNeeded] = useState(20);
  const [priority, setPriority] = useState<Priority>("high");
  const [note, setNote] = useState("");

  const canManage = role === "ngo" || role === "admin";

  const placeNeeds = useMemo(
    () => needs.filter((n) => n.placeId === activePlace?.id),
    [needs, activePlace]
  );

  const handleAddNeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !activePlace) {
      toast.error("Switch to NGO or Admin role to modify needs.");
      return;
    }
    await upsertNeed({
      id: `n_${Date.now().toString(36)}`,
      placeId: activePlace.id,
      category,
      ageGroup,
      quantityNeeded,
      quantityFulfilled: 0,
      priority,
      createdAt: new Date().toISOString(),
      note: note.trim() || undefined,
    });
    setNote("");
    toast.success("Shelter need added.");
  };

  const handleTogglePriority = async (needId: string, nextPriority: Priority) => {
    if (!canManage) {
      toast.error("Switch to NGO role first.");
      return;
    }
    const existing = needs.find((n) => n.id === needId);
    if (!existing) return;
    await upsertNeed({ ...existing, priority: nextPriority });
    toast.success(`Need priority updated to ${nextPriority}.`);
  };

  const handleMarkFulfilled = async (needId: string) => {
    if (!canManage) {
      toast.error("Switch to NGO role first.");
      return;
    }
    const existing = needs.find((n) => n.id === needId);
    if (!existing) return;
    const hasLinkedClaim = bundles.some(
      (b) =>
        (b.status === "claimed" || b.status === "picked_up") &&
        b.targetNeedId === needId
    );
    await upsertNeed({ ...existing, quantityFulfilled: existing.quantityNeeded });
    if (hasLinkedClaim) {
      toast.info(
        "Need marked fulfilled! Active volunteer claim notified with reassign suggestion."
      );
    } else {
      toast.success("Need marked fulfilled.");
    }
  };

  const handleUpdateBeds = async (delta: number) => {
    if (!canManage || !activePlace) {
      toast.error("Switch to NGO role to update bed counts.");
      return;
    }
    const current = activePlace.bedsAvailable ?? 0;
    const next = Math.max(
      0,
      Math.min(activePlace.bedsTotal ?? 100, current + delta)
    );
    await updateBeds(activePlace.id, next);
    toast.success(`Updated open beds to ${next}.`);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <h1 className="text-[22px] font-bold text-[var(--ink)] tracking-tight">
          NGO &amp; Shelter Console
        </h1>

        <select
          value={activePlace?.id || ""}
          onChange={(e) => setSelectedPlaceId(e.target.value)}
          aria-label="Select NGO or Shelter"
          className="px-3 h-10 text-xs font-semibold border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        >
          {ngoPlaces.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.area})
            </option>
          ))}
        </select>
      </div>

      {!canManage && (
        <div className="rounded-[24px] bg-[var(--accent-soft)] border border-amber-300/60 dark:border-amber-800/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--ink)]">
            <Lock
              className="w-4 h-4 shrink-0 text-[var(--accent-ink)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              Switch to a Shelter / NGO profile to update bed counts and shelter requests.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRole("ngo", "u_ngo_smit")}
            className="px-4 min-h-[44px] text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full whitespace-nowrap hover:opacity-90"
          >
            Continue as Smit Foundation
          </button>
        </div>
      )}

      {/* Bed Availability Card */}
      {activePlace && activePlace.bedsTotal !== undefined && (
        <div className="midnight-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <ProgressRing
              available={activePlace.bedsAvailable ?? 0}
              total={activePlace.bedsTotal}
              size={68}
            />
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-soft)]">
                <BedDouble
                  className="w-4 h-4 text-[var(--accent)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Nightly Bed Capacity Control
              </div>
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                {activePlace.name}
              </h2>
              <BedsSummary place={activePlace} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleUpdateBeds(-1)}
              disabled={!canManage}
              className="px-4 min-h-[44px] text-xs font-semibold border border-[var(--line)] bg-[var(--surface-subtle)] text-[var(--ink)] rounded-full hover:opacity-85 disabled:opacity-40"
            >
              -1 Bed
            </button>
            <button
              type="button"
              onClick={() => handleUpdateBeds(1)}
              disabled={!canManage}
              className="px-4 min-h-[44px] text-xs font-semibold border border-[var(--line)] bg-[var(--surface-subtle)] text-[var(--ink)] rounded-full hover:opacity-85 disabled:opacity-40"
            >
              +1 Bed
            </button>
            <button
              type="button"
              onClick={() => canManage && updateBeds(activePlace.id, 0)}
              disabled={!canManage}
              className="px-4 min-h-[44px] text-xs font-semibold text-[var(--danger)] bg-[var(--danger-soft)] hover:opacity-90 rounded-full disabled:opacity-40"
            >
              Mark Full (0)
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Need Form */}
        <form
          onSubmit={handleAddNeed}
          className="lg:col-span-5 midnight-card p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[var(--ink)] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
            Add Shelter Need
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ink)]">Item</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
              >
                <option value="blanket">Blanket</option>
                <option value="jacket">Jacket</option>
                <option value="sweater">Sweater</option>
                <option value="socks">Socks</option>
                <option value="shawl">Shawl</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ink)]">Age Group</label>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                className="w-full px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
              >
                <option value="any">Any</option>
                <option value="kids">Kids</option>
                <option value="adult">Adult</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ink)]">Quantity</label>
              <input
                type="number"
                min={1}
                max={500}
                value={quantityNeeded}
                onChange={(e) =>
                  setQuantityNeeded(Math.max(1, parseInt(e.target.value || "1", 10)))
                }
                className="w-full px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)] tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ink)]">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--ink)]">
              Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Needed before 10 PM outreach run"
              className="w-full px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            />
          </div>

          <button
            type="submit"
            disabled={!canManage}
            className="w-full min-h-[48px] text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white hover:opacity-90 disabled:opacity-40 rounded-full transition-opacity"
          >
            Publish Shelter Need
          </button>
        </form>

        {/* Existing Needs */}
        <div className="lg:col-span-7 space-y-3.5">
          {placeNeeds.length === 0 ? (
            <EmptyState
              icon={<PackageOpen className="w-6 h-6" strokeWidth={1.75} />}
              title="No active shelter needs"
              description="Use the form on the left to publish blankets or warm clothing requests for this shelter."
            />
          ) : (
            placeNeeds.map((need) => (
              <div
                key={need.id}
                className="midnight-card p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display text-base font-bold text-[var(--ink)] capitalize">
                    {need.quantityNeeded} {need.ageGroup} {need.category}(s)
                  </div>
                  <PriorityLabel priority={need.priority} />
                </div>

                <ProgressBar
                  fulfilled={need.quantityFulfilled}
                  needed={need.quantityNeeded}
                />

                {need.note && (
                  <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
                    {need.note}
                  </p>
                )}

                <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center gap-2.5">
                  <select
                    value={need.priority}
                    disabled={!canManage}
                    onChange={(e) =>
                      handleTogglePriority(need.id, e.target.value as Priority)
                    }
                    aria-label="Update need priority"
                    className="px-3 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
                  >
                    <option value="urgent">Priority: Urgent</option>
                    <option value="high">Priority: High</option>
                    <option value="normal">Priority: Normal</option>
                  </select>

                  {need.quantityFulfilled < need.quantityNeeded && (
                    <button
                      type="button"
                      onClick={() => handleMarkFulfilled(need.id)}
                      disabled={!canManage}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-xs font-semibold text-[var(--success)] bg-[var(--success-soft)] hover:opacity-90 rounded-full disabled:opacity-40"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Mark Fulfilled (Simulates Reassign Alert)
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      if (!canManage) return;
                      await deleteNeed(need.id);
                      toast.info("Need removed.");
                    }}
                    disabled={!canManage}
                    aria-label="Delete need"
                    className="ml-auto w-11 h-11 rounded-full flex items-center justify-center text-[var(--ink-soft)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-40 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
