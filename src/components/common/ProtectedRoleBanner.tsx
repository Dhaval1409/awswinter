import { Lock } from "lucide-react";
import React, { useState } from "react";
import { toast } from "sonner";
import { useAppStore } from "../../store/useAppStore.ts";

export function ProtectedRoleBanner({
  targetRole,
  userId,
  buttonLabel,
  description,
}: {
  targetRole: "ngo" | "admin";
  userId: string;
  buttonLabel: string;
  description: string;
}) {
  const { authStatus, elevateRole, bootstrapAdminPasscode } = useAppStore();
  const [passcode, setPasscode] = useState("");
  const [setupPasscode, setSetupPasscode] = useState("");
  const [busy, setBusy] = useState(false);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupPasscode.trim().length < 4) {
      toast.error("Passcode must be at least 4 characters.");
      return;
    }
    setBusy(true);
    try {
      const res = await bootstrapAdminPasscode(setupPasscode.trim());
      if (res.ok) {
        const elev = await elevateRole(targetRole, setupPasscode.trim(), userId);
        if (elev.ok) {
          toast.success(`Passcode set & verified as ${buttonLabel}!`);
        }
        setSetupPasscode("");
      } else {
        toast.error(res.reason || "Could not save passcode.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await elevateRole(targetRole, passcode, userId);
      if (res.ok) {
        toast.success(`Verified as ${buttonLabel}`);
        setPasscode("");
      } else {
        toast.error(res.reason || "Incorrect passcode.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[16px] bg-[var(--accent-soft)] border border-amber-300/60 dark:border-amber-800/60 p-3.5 space-y-2.5">
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink)]">
        <Lock
          className="w-4 h-4 shrink-0 text-[var(--accent-ink)]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>{description}</span>
      </div>

      {!authStatus.passcodeConfigured ? (
        <form onSubmit={handleBootstrap} className="flex flex-wrap gap-2">
          <input
            type="password"
            value={setupPasscode}
            onChange={(e) => setSetupPasscode(e.target.value)}
            placeholder="First-time setup: create Admin/NGO passcode..."
            className="flex-1 min-w-[200px] px-3 h-9 text-xs border border-[var(--line)] rounded-xl bg-[var(--surface)]"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 h-9 text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full whitespace-nowrap"
          >
            Set Passcode &amp; Unlock
          </button>
        </form>
      ) : (
        <form onSubmit={handleUnlock} className="flex flex-wrap gap-2">
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter Admin/NGO passcode..."
            className="flex-1 min-w-[180px] px-3 h-9 text-xs border border-[var(--line)] rounded-xl bg-[var(--surface)]"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 h-9 text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full whitespace-nowrap"
          >
            {buttonLabel}
          </button>
        </form>
      )}
    </div>
  );
}
