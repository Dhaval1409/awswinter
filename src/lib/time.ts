import { formatDistanceToNowStrict } from "date-fns";

export function formatCountdown(expiresAtIso?: string, nowMs = Date.now()): string {
  if (!expiresAtIso) return "—";
  const target = new Date(expiresAtIso).getTime();
  const diff = target - nowMs;
  if (diff <= 0) return "Expired";
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}`;
}

export function formatRelativeTime(iso: string): string {
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
  } catch {
    return "recently";
  }
}
