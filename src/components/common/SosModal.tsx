import { AlertTriangle, MapPinPlus, Phone, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { useAppStore } from "../../store/useAppStore.ts";
import { useRouter } from "./RouterContext.tsx";

interface SosModalProps {
  open: boolean;
  onClose: () => void;
}

export function SosModal({ open, onClose }: SosModalProps) {
  const { navigate } = useRouter();
  const places = useAppStore((s) => s.places);
  const [confirmNumber, setConfirmNumber] = useState<{
    label: string;
    tel: string;
  } | null>(null);

  if (!open) return null;

  const nearestNgo =
    places.find((p) => p.id === "p5" && p.verified) ||
    places.find((p) => p.verified && p.contactPhone);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--line)] bg-[var(--danger-soft)]">
          <div className="flex items-center gap-2.5 text-[#E5484D] dark:text-[#FF6369]">
            <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 id="sos-modal-title" className="text-base font-bold">
              Emergency Cold-Exposure Help
            </h2>
          </div>
          <button
            onClick={() => {
              setConfirmNumber(null);
              onClose();
            }}
            aria-label="Close emergency dialog"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3 p-4 bg-[var(--surface-subtle)] rounded-2xl text-xs text-[var(--ink-soft)] leading-relaxed">
            <AlertTriangle
              className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p>
              This platform coordinates volunteers and shelters and is{" "}
              <strong className="text-[var(--ink)]">not a substitute for 108/112 emergency care</strong>.
              If someone is unconscious or shivering badly, call immediately.
            </p>
          </div>

          {confirmNumber ? (
            <div className="p-4 border border-[#E5484D]/40 bg-[var(--danger-soft)] rounded-2xl space-y-3">
              <p className="text-sm font-semibold">
                Confirm call to <strong>{confirmNumber.label}</strong> ({confirmNumber.tel})?
              </p>
              <div className="flex items-center gap-3">
                <a
                  href={`tel:${confirmNumber.tel.replace(/\s+/g, "")}`}
                  onClick={() => setConfirmNumber(null)}
                  className="px-5 min-h-[44px] inline-flex items-center text-xs font-semibold text-white bg-[#E5484D] hover:opacity-90 rounded-full transition-opacity"
                >
                  Call {confirmNumber.tel} Now
                </a>
                <button
                  onClick={() => setConfirmNumber(null)}
                  className="px-5 min-h-[44px] text-xs font-semibold bg-[var(--surface)] border border-[var(--line)] rounded-full"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                onClick={() => setConfirmNumber({ label: "108 Ambulance", tel: "108" })}
                className="w-full flex items-center justify-between px-4 min-h-[60px] rounded-2xl border border-[#E5484D]/35 bg-[var(--danger-soft)] text-left transition-transform active:scale-[0.99]"
              >
                <div>
                  <div className="text-sm font-bold text-[#E5484D] dark:text-[#FF6369]">
                    108 — Medical Ambulance
                  </div>
                  <div className="text-xs text-[var(--ink-soft)]">
                    Hypothermia, unconsciousness, breathing trouble
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E5484D] dark:text-[#FF6369] shrink-0">
                  <Phone className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  108
                </span>
              </button>

              <button
                onClick={() => setConfirmNumber({ label: "112 Emergency", tel: "112" })}
                className="w-full flex items-center justify-between px-4 min-h-[60px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-left transition-colors"
              >
                <div>
                  <div className="text-sm font-bold">112 — National Helpline</div>
                  <div className="text-xs text-[var(--ink-soft)]">
                    Police, rescue, and overnight street help
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold shrink-0">
                  <Phone className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  112
                </span>
              </button>

              {nearestNgo && nearestNgo.contactPhone && (
                <button
                  onClick={() =>
                    setConfirmNumber({
                      label: nearestNgo.name,
                      tel: nearestNgo.contactPhone!,
                    })
                  }
                  className="w-full flex items-center justify-between px-4 min-h-[60px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-left transition-colors"
                >
                  <div>
                    <div className="text-sm font-bold">24h Shelter: {nearestNgo.name}</div>
                    <div className="text-xs text-[var(--ink-soft)]">
                      {nearestNgo.area} · {nearestNgo.contactPhone}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-ink)] shrink-0">
                    <Phone className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    Call
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between gap-4">
            <span className="text-xs text-[var(--ink-soft)]">
              Needs blankets or shelter outreach?
            </span>
            <button
              onClick={() => {
                onClose();
                navigate("/report");
              }}
              className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full whitespace-nowrap"
            >
              <MapPinPlus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Spot & Pin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
