import { Clock, ExternalLink, PackageCheck, Truck, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "../components/common/RouterContext.tsx";
import { EmptyState } from "../components/ui/MidnightUI.tsx";
import { DEMO_USERS } from "../data/seed.ts";
import { formatCountdown } from "../lib/time.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { Priority } from "../types/index.ts";

const PRIORITY_RANK: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
};

export function MyClaimsPage() {
  const { navigate } = useRouter();
  const {
    role,
    currentUserId,
    setRole,
    bundles,
    places,
    needs,
    markPickedUp,
    markDelivered,
    releaseClaim,
  } = useAppStore();

  const [selectedNeedByBundle, setSelectedNeedByBundle] = useState<
    Record<string, string>
  >({});
  const [otpByBundle, setOtpByBundle] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const currentUser = DEMO_USERS.find((u) => u.id === currentUserId);

  const myBundles = useMemo(
    () => bundles.filter((b) => b.claimedBy === currentUserId),
    [bundles, currentUserId]
  );

  const sortedOpenNeeds = useMemo(() => {
    return [...needs]
      .filter((n) => n.quantityFulfilled < n.quantityNeeded)
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }, [needs]);

  const handleDeliver = async (
    bundleId: string,
    fallbackNeedId?: string,
    handoverCode?: string
  ) => {
    const targetNeedId =
      selectedNeedByBundle[bundleId] ||
      fallbackNeedId ||
      sortedOpenNeeds[0]?.id ||
      "";
    const enteredOtp = otpByBundle[bundleId] || handoverCode;
    const res = await markDelivered(bundleId, targetNeedId, enteredOtp);
    if (res.ok) {
      toast.success(
        "Delivery verified with OTP! Shelter need progress updated & archived."
      );
    } else {
      toast.error(res.reason || "Could not mark delivered.");
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[var(--ink)] tracking-tight">
            My Volunteer Claims
          </h1>
          <p className="text-xs text-[var(--ink-soft)]">
            Active assignments for{" "}
            <strong className="text-[var(--ink)]">{currentUser?.name}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/bundles")}
          className="px-3.5 h-9 text-xs font-semibold text-[var(--ink)] bg-[var(--surface)] border border-[var(--line)] hover:opacity-85 rounded-full whitespace-nowrap"
        >
          Browse Bundles
        </button>
      </div>

      {role !== "volunteer" && (
        <div className="rounded-[24px] bg-[var(--accent-soft)] border border-amber-300/60 dark:border-amber-800/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-medium text-[var(--ink)]">
            Switch to a Volunteer profile to inspect and deliver active bundle claims.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRole("volunteer", "u_vol_karan")}
              className="px-4 min-h-[44px] text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full"
            >
              Karan Patel
            </button>
            <button
              type="button"
              onClick={() => setRole("volunteer", "u_vol_meera")}
              className="px-4 min-h-[44px] text-xs font-semibold text-[var(--ink)] bg-[var(--surface)] border border-[var(--line)] rounded-full"
            >
              Meera Joshi
            </button>
          </div>
        </div>
      )}

      {myBundles.length === 0 ? (
        <EmptyState
          icon={<PackageCheck className="w-6 h-6" strokeWidth={1.75} />}
          title="No bundles claimed yet"
          description={`No pickup assignments are currently active under ${currentUser?.name}. Claim a winter relief bundle to start a delivery.`}
          ctaLabel="Claim a Relief Bundle"
          onCta={() => navigate("/bundles")}
        />
      ) : (
        <div className="space-y-4">
          {myBundles.map((bundle) => {
            const pickupPlace = places.find((p) => p.id === bundle.pickupPlaceId);
            const selectedNeedId =
              selectedNeedByBundle[bundle.id] ||
              bundle.targetNeedId ||
              sortedOpenNeeds[0]?.id ||
              "";

            return (
              <div
                key={bundle.id}
                className="midnight-card p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[var(--ink-soft)] font-mono">
                      <span>{bundle.id.toUpperCase()}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-sans font-semibold text-[var(--ink)] px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                        {bundle.status.replace("_", " ")}
                      </span>
                      {bundle.handoverCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-bold text-[var(--accent-ink)]">
                            OTP {bundle.handoverCode}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                      {bundle.items
                        .map((i) => `${i.quantity} ${i.ageGroup} ${i.category}`)
                        .join(" + ")}
                    </h2>
                    {pickupPlace && (
                      <p className="text-xs text-[var(--ink-soft)]">
                        Pickup:{" "}
                        <strong className="text-[var(--ink)]">
                          {pickupPlace.name}
                        </strong>{" "}
                        — {pickupPlace.address}
                      </p>
                    )}
                    {bundle.deliveredProofNote && (
                      <p className="text-xs font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                        {bundle.deliveredProofNote}
                      </p>
                    )}
                  </div>

                  {bundle.status === "claimed" && bundle.claimExpiresAt && (
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[var(--accent-soft)] rounded-full text-xs font-mono font-semibold text-[var(--accent-ink)] tabular-nums">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Expires in {formatCountdown(bundle.claimExpiresAt, nowMs)}
                    </div>
                  )}
                </div>

                {bundle.status !== "delivered" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--line)] items-end">
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[var(--ink)]">
                          Target Shelter Need (Urgent First)
                        </label>
                        <select
                          value={selectedNeedId}
                          onChange={(e) =>
                            setSelectedNeedByBundle((prev) => ({
                              ...prev,
                              [bundle.id]: e.target.value,
                            }))
                          }
                          className="w-full px-3.5 min-h-[44px] text-xs border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                        >
                          {sortedOpenNeeds.map((n) => {
                            const p = places.find((pl) => pl.id === n.placeId);
                            return (
                              <option key={n.id} value={n.id}>
                                [{n.priority.toUpperCase()}] {p?.name} — {n.category} (
                                {n.quantityFulfilled}/{n.quantityNeeded})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {bundle.handoverCode && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={4}
                            value={otpByBundle[bundle.id] ?? ""}
                            onChange={(e) =>
                              setOtpByBundle((prev) => ({
                                ...prev,
                                [bundle.id]: e.target.value,
                              }))
                            }
                            placeholder={`Enter 4-digit OTP (e.g. ${bundle.handoverCode})`}
                            className="flex-1 px-3 h-9 text-xs font-mono border border-[var(--line)] rounded-xl bg-[var(--bg)]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center md:justify-end gap-2.5">
                      {pickupPlace && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${pickupPlace.lat},${pickupPlace.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-xs font-semibold text-[var(--ink)] bg-[var(--surface-subtle)] hover:opacity-85 rounded-full"
                        >
                          Open in Maps
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </a>
                      )}

                      {bundle.status === "claimed" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await markPickedUp(bundle.id);
                            if (res.ok) toast.success("Marked as picked up!");
                          }}
                          className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white hover:opacity-90 rounded-full"
                        >
                          <Truck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Mark Picked Up
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleDeliver(
                            bundle.id,
                            bundle.targetNeedId,
                            bundle.handoverCode
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-xs font-semibold text-white bg-[#16A34A] hover:opacity-90 rounded-full"
                      >
                        <PackageCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Verify &amp; Deliver
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await releaseClaim(bundle.id);
                          toast.info("Claim released; bundle returned to Available.");
                        }}
                        className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-xs font-semibold text-[var(--danger)] bg-[var(--danger-soft)] hover:opacity-90 rounded-full"
                      >
                        <XCircle className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Cancel Claim
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
