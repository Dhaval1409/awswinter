import { Place } from "../types/index.ts";

export const AHMEDABAD_CENTER = {
  lat: 23.0225,
  lng: 72.5714,
};

export const AREA_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Navrangpura: { lat: 23.0365, lng: 72.559 },
  Vastrapur: { lat: 23.031, lng: 72.529 },
  Naranpura: { lat: 23.058, lng: 72.555 },
  "Ashram Road": { lat: 23.038, lng: 72.57 },
  Shahibaug: { lat: 23.059, lng: 72.59 },
  Bodakdev: { lat: 23.042, lng: 72.51 },
  Riverfront: { lat: 23.027, lng: 72.571 },
  Kalupur: { lat: 23.0285, lng: 72.599 },
  Paldi: { lat: 23.012, lng: 72.562 },
  Maninagar: { lat: 22.997, lng: 72.603 },
  "Sanand Rural": { lat: 22.992, lng: 72.382 },
};

export function getAlertCoordinates(area: string): { lat: number; lng: number } {
  const lower = area.toLowerCase();
  if (lower.includes("kutch") || lower.includes("naliya")) {
    return { lat: 23.2599, lng: 68.8266 };
  }
  if (lower.includes("banaskantha")) {
    return { lat: 24.1724, lng: 72.4346 };
  }
  if (lower.includes("sanand")) {
    return AREA_COORDINATES["Sanand Rural"];
  }
  return AHMEDABAD_CENTER;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function findNearestPlace<T extends { lat: number; lng: number }>(
  lat: number,
  lng: number,
  candidates: T[]
): { item: T; distanceKm: number } | null {
  if (candidates.length === 0) return null;
  let best = candidates[0];
  let bestDist = haversineKm(lat, lng, best.lat, best.lng);
  for (let i = 1; i < candidates.length; i++) {
    const dist = haversineKm(lat, lng, candidates[i].lat, candidates[i].lng);
    if (dist < bestDist) {
      best = candidates[i];
      bestDist = dist;
    }
  }
  return { item: best, distanceKm: bestDist };
}

export function isPlaceOpenNow(place: Place, now = new Date()): boolean {
  if (place.open24h) return true;
  if (place.openHour !== undefined && place.closeHour !== undefined) {
    const hour = now.getHours() + now.getMinutes() / 60;
    return hour >= place.openHour && hour < place.closeHour;
  }
  const lower = place.hours.toLowerCase();
  if (lower.includes("24")) return true;
  const hour = now.getHours();
  return hour >= 9 && hour < 19;
}

export function formatShortPlaceName(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, "").trim();
}

function formatHourShort(decimalHour: number): string {
  const whole = Math.floor(decimalHour);
  const mins = Math.round((decimalHour - whole) * 60);
  const period = whole >= 12 ? "PM" : "AM";
  const h12 = whole % 12 === 0 ? 12 : whole % 12;
  return mins > 0
    ? `${h12}:${String(mins).padStart(2, "0")} ${period}`
    : `${h12} ${period}`;
}

export function formatShortHours(place: Place): string {
  if (place.open24h) return "Open 24h";
  if (place.closeHour !== undefined) {
    return `Open till ${formatHourShort(place.closeHour)}`;
  }
  const lower = place.hours.toLowerCase();
  if (lower.includes("24")) return "Open 24h";
  if (lower.includes("7 pm")) return "Open till 7 PM";
  return "Open till 6 PM";
}
