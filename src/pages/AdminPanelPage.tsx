import { CheckCircle2, Lock, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "../components/common/RouterContext.tsx";
import { PlaceTypeText } from "../components/common/StatusSignals.tsx";
import { EmptyState, PlaceTypeIcon } from "../components/ui/MidnightUI.tsx";
import { useAppStore } from "../store/useAppStore.ts";

export function AdminPanelPage() {
  const { navigate } = useRouter();
  const { role, setRole, places, needs, bundles, verifyPlace } = useAppStore();

  const pendingPlaces = places.filter((p) => !p.verified);
  const verifiedPlaces = places.filter((p) => p.verified);
  const openNeedsCount = needs.filter(
    (n) => n.quantityFulfilled < n.quantityNeeded
  ).length;
  const activeClaimsCount = bundles.filter(
    (b) => b.status === "claimed" || b.status === "picked_up"
  ).length;

  const isAdmin = role === "admin";

  const handleDecision = async (placeId: string, approve: boolean) => {
    if (!isAdmin) {
      toast.error("Cedar policy VerifyPlace requires Admin role.");
      return;
    }
    await verifyPlace(placeId, approve);
    if (approve) {
      toast.success("Place approved! Now visible on the Ahmedabad Relief Map.");
    } else {
      toast.info("Pending listing rejected and removed.");
    }
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-[22px] font-bold text-[var(--ink)] tracking-tight">
          Admin Verification Queue
        </h1>
        <p className="text-xs text-[var(--ink-soft)] mt-0.5">
          Verify new shelters before they appear on the public map.
        </p>
      </div>

      {!isAdmin && (
        <div className="rounded-[16px] bg-[var(--accent-soft)] border border-amber-300/60 dark:border-amber-800/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink)]">
            <Lock
              className="w-4 h-4 shrink-0 text-[var(--accent-ink)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              Only Admin coordinators can approve or reject new shelters.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRole("admin", "u_admin")}
            className="px-4 h-9 text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full whitespace-nowrap self-start sm:self-auto"
          >
            Continue as Admin
          </button>
        </div>
      )}

      {/* Platform Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="midnight-card p-3">
          <div className="text-[11px] font-medium text-[var(--ink-soft)]">
            Total Places
          </div>
          <div className="text-xl font-bold text-[var(--ink)] tabular-nums mt-0.5">
            {places.length}
          </div>
        </div>
        <div className="midnight-card p-3">
          <div className="text-[11px] font-medium text-[var(--ink-soft)]">
            Verified on Map
          </div>
          <div className="text-xl font-bold text-[var(--success)] tabular-nums mt-0.5">
            {verifiedPlaces.length}
          </div>
        </div>
        <div className="midnight-card p-3">
          <div className="text-[11px] font-medium text-[var(--ink-soft)]">
            Open Needs
          </div>
          <div className="text-xl font-bold text-[var(--accent-ink)] tabular-nums mt-0.5">
            {openNeedsCount}
          </div>
        </div>
        <div className="midnight-card p-3">
          <div className="text-[11px] font-medium text-[var(--ink-soft)]">
            Active Claims
          </div>
          <div className="text-xl font-bold text-[var(--ink)] tabular-nums mt-0.5">
            {activeClaimsCount}
          </div>
        </div>
      </div>

      {/* Pending Queue */}
      <div className="midnight-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--line)] bg-[var(--surface-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <ShieldCheck
              className="w-4 h-4 text-[var(--accent)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Pending Verification ({pendingPlaces.length})
          </div>
          <button
            type="button"
            onClick={() => navigate("/map")}
            className="px-3.5 min-h-[38px] rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)] hover:opacity-85"
          >
            Inspect Live Map
          </button>
        </div>

        {pendingPlaces.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldCheck className="w-6 h-6 text-[var(--success)]" strokeWidth={1.75} />}
              title="Verification queue clear"
              description="All shelters and collection points have been reviewed. No pending approvals right now."
              ctaLabel="View Verified Map"
              onCta={() => navigate("/map")}
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {pendingPlaces.map((place) => (
              <div
                key={place.id}
                className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink)] flex items-center justify-center shrink-0">
                    <PlaceTypeIcon type={place.type} className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-[var(--ink-soft)] flex flex-wrap items-center gap-1.5">
                      <PlaceTypeText type={place.type} />
                      <span>· {place.area} ·</span>
                      <span className="font-mono">
                        ({place.lat.toFixed(4)}, {place.lng.toFixed(4)})
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                      {place.name}
                    </h2>
                    <p className="text-xs text-[var(--ink-soft)]">
                      {place.address} · {place.hours}
                    </p>
                    {place.bedsTotal !== undefined && (
                      <p className="text-xs text-[var(--ink)] font-medium">
                        Capacity: {place.bedsAvailable}/{place.bedsTotal} beds ·{" "}
                        {place.transportAvailable ? "Transport available" : "Walk-in only"}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDecision(place.id, true)}
                    disabled={!isAdmin}
                    className="inline-flex items-center gap-1.5 px-5 min-h-[46px] text-xs font-semibold text-white bg-[#16A34A] hover:opacity-90 disabled:opacity-40 rounded-full"
                  >
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    Approve & Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(place.id, false)}
                    disabled={!isAdmin}
                    className="inline-flex items-center gap-1.5 px-5 min-h-[46px] text-xs font-semibold text-[var(--danger)] bg-[var(--danger-soft)] hover:opacity-90 disabled:opacity-40 rounded-full"
                  >
                    <XCircle className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
