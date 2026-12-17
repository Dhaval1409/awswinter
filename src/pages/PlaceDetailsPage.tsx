import {
  ArrowLeft,
  Car,
  Flame,
  Navigation,
  PackageOpen,
  Phone,
} from "lucide-react";
import { useState } from "react";
import { useRouter } from "../components/common/RouterContext.tsx";
import {
  PlaceTypeText,
  PriorityLabel,
  ProgressBar,
  VerifiedLabel,
} from "../components/common/StatusSignals.tsx";
import { ReliefLeafletMap } from "../components/map/ReliefLeafletMap.tsx";
import {
  EmptyState,
  HeroWavePattern,
  ProgressRing,
  SegmentedControl,
} from "../components/ui/MidnightUI.tsx";
import { findNearestPlace, formatDistance, isPlaceOpenNow } from "../lib/geo.ts";
import { useAppStore } from "../store/useAppStore.ts";

export function PlaceDetailsPage({ placeId }: { placeId: string }) {
  const { navigate } = useRouter();
  const { places, stock, needs, bundles } = useAppStore();
  const [tab, setTab] = useState<"stock" | "needs" | "bundles">("needs");

  const place = places.find((p) => p.id === placeId);
  if (!place) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<PackageOpen className="w-5 h-5" strokeWidth={1.75} />}
          title="Relief Centre Not Found"
          description="This place may have been removed or is not verified yet."
          ctaLabel="Back to Explore Map"
          onCta={() => navigate("/map")}
        />
      </div>
    );
  }

  const placeStock = stock.filter((s) => s.placeId === place.id);
  const placeNeeds = needs.filter((n) => n.placeId === place.id);
  const placeBundles = bundles.filter(
    (b) => b.pickupPlaceId === place.id && b.status === "available"
  );
  const openNow = isPlaceOpenNow(place);

  const openShelters = places.filter(
    (p) => p.verified && p.type === "shelter" && (p.bedsAvailable ?? 0) > 0
  );
  const nearestShelterForHospital =
    place.type === "hospital"
      ? findNearestPlace(place.lat, place.lng, openShelters)
      : null;

  return (
    <div className="space-y-3.5">
      <button
        type="button"
        onClick={() => navigate("/map")}
        className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold hover:opacity-85"
      >
        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
        Explore
      </button>

      {/* Compact Dark Hero Header (max ~140px feel) */}
      <section className="relative overflow-hidden bg-[#111113] dark:bg-[#1F1F23] text-white rounded-[20px] p-3.5 space-y-2.5">
        <HeroWavePattern />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-300">
              <PlaceTypeText type={place.type} />
              <span>· {place.area} ·</span>
              <VerifiedLabel verified={place.verified} />
              <span className={openNow ? "text-[#4ADE80] font-semibold" : "text-zinc-400"}>
                · {openNow ? "Open" : "Closed"}
              </span>
            </div>

            <h1 className="text-[19px] sm:text-[22px] font-bold tracking-tight leading-tight line-clamp-2">
              {place.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-zinc-300">
              <span className="truncate">{place.hours}</span>
              {place.transportAvailable && (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Car className="w-3 h-3" strokeWidth={1.75} />
                  Van
                </span>
              )}
              {place.hasBonfireOrWarmSpace && (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Flame className="w-3 h-3" strokeWidth={1.75} />
                  Warm
                </span>
              )}
            </div>
          </div>

          {place.bedsTotal !== undefined && (
            <div className="flex items-center gap-2 bg-white/10 rounded-2xl px-2.5 py-1.5 shrink-0">
              <ProgressRing
                available={place.bedsAvailable ?? 0}
                total={place.bedsTotal}
                size={44}
              />
              <div className="text-[11px] leading-tight hidden sm:block">
                <div className="font-bold text-white">Beds</div>
                <div className="text-zinc-300 tabular-nums">
                  {place.bedsAvailable ?? 0}/{place.bedsTotal}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-white text-zinc-950 text-xs font-bold hover:opacity-90"
          >
            <Navigation className="w-3.5 h-3.5" strokeWidth={1.75} />
            Directions
          </a>

          {place.contactPhone && (
            <a
              href={`tel:${place.contactPhone.replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full border border-white/25 text-white text-xs font-semibold hover:bg-white/10"
            >
              <Phone className="w-3.5 h-3.5" strokeWidth={1.75} />
              Call
            </a>
          )}

          <button
            type="button"
            onClick={() => navigate("/donate")}
            className="px-3.5 h-9 rounded-full bg-[var(--accent)] text-zinc-950 text-xs font-bold hover:opacity-90"
          >
            Donate Here
          </button>
        </div>
      </section>

      {nearestShelterForHospital && (
        <div className="midnight-card p-3 bg-[var(--accent-soft)] border-[var(--accent)]/30 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[var(--accent-ink)]">
              Attendant Shelter Match
            </div>
            <p className="text-[12.5px] text-[var(--ink)] truncate">
              {nearestShelterForHospital.item.name} (
              {formatDistance(nearestShelterForHospital.distanceKm)} ·{" "}
              {nearestShelterForHospital.item.bedsAvailable} beds)
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/places/${nearestShelterForHospital.item.id}`)}
            className="px-3.5 h-9 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            View
          </button>
        </div>
      )}

      {/* Segmented Control Tabs + Mini 3D Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-2.5">
          <SegmentedControl
            layoutId="place-details-tabs"
            value={tab}
            onChange={setTab}
            options={[
              { value: "needs", label: `Needs (${placeNeeds.length})` },
              { value: "stock", label: `Stock (${placeStock.length})` },
              { value: "bundles", label: `Bundles (${placeBundles.length})` },
            ]}
          />

          {tab === "needs" && (
            <div className="space-y-2">
              {placeNeeds.length === 0 ? (
                <EmptyState
                  icon={<PackageOpen className="w-5 h-5" strokeWidth={1.75} />}
                  title="No active needs"
                  description="This centre has no unfulfilled clothing or blanket requests right now."
                />
              ) : (
                placeNeeds.map((need) => (
                  <div key={need.id} className="midnight-card p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[15px] font-semibold capitalize truncate">
                        {need.quantityNeeded} {need.category}s ({need.ageGroup})
                      </h2>
                      <PriorityLabel priority={need.priority} />
                    </div>
                    <ProgressBar
                      fulfilled={need.quantityFulfilled}
                      needed={need.quantityNeeded}
                    />
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11.5px] text-[var(--ink-soft)] truncate">
                        {need.note || place.address}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/donate?needId=${need.id}&category=${need.category}`)
                        }
                        className="px-3.5 h-8 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold shrink-0"
                      >
                        Help →
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "stock" && (
            <div className="midnight-card overflow-hidden">
              {placeStock.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--ink-soft)]">
                  No reserve stock logged here.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--line)] text-[11px] text-[var(--ink-soft)]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Category</th>
                      <th className="px-4 py-2.5 font-semibold">Age</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {placeStock.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-2.5 capitalize font-semibold">
                          {item.category}
                        </td>
                        <td className="px-4 py-2.5 capitalize text-[var(--ink-soft)]">
                          {item.ageGroup}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold">
                          {item.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === "bundles" && (
            <div className="space-y-2">
              {placeBundles.length === 0 ? (
                <EmptyState
                  icon={<PackageOpen className="w-5 h-5" strokeWidth={1.75} />}
                  title="No pickup bundles waiting"
                  description="All bundles from this hub have already been claimed or delivered."
                  ctaLabel="Browse Pickups"
                  onCta={() => navigate("/bundles")}
                />
              ) : (
                placeBundles.map((b) => (
                  <div
                    key={b.id}
                    className="midnight-card p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] text-[var(--ink-soft)]">
                        {b.id.toUpperCase()} · {b.donorName}
                      </div>
                      <div className="text-[13.5px] font-bold capitalize truncate">
                        {b.items
                          .map((i) => `${i.quantity} ${i.ageGroup} ${i.category}(s)`)
                          .join(", ")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/bundles")}
                      className="px-4 h-9 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Claim
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <ReliefLeafletMap
            places={[place]}
            center={{ lat: place.lat, lng: place.lng }}
            zoom={14}
            heightClass="h-56"
          />
        </div>
      </div>
    </div>
  );
}
