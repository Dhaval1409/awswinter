import { motion } from "framer-motion";
import {
  BedDouble,
  ChevronDown,
  ChevronUp,
  LocateFixed,
  Navigation,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "../components/common/LanguageContext.tsx";
import { useRouter } from "../components/common/RouterContext.tsx";
import { ReliefLeafletMap } from "../components/map/ReliefLeafletMap.tsx";
import {
  BottomSheet,
  Chip,
  EmptyState,
  PlaceRow,
} from "../components/ui/MidnightUI.tsx";
import {
  AHMEDABAD_CENTER,
  formatShortPlaceName,
  haversineKm,
  isPlaceOpenNow,
} from "../lib/geo.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { ItemCategory, PlaceType } from "../types/index.ts";

const QUICK_CHIPS: {
  id: string;
  label: string;
  dotColor?: string;
  types?: PlaceType[];
}[] = [
  { id: "all", label: "All" },
  { id: "shelter", label: "Night Shelters", dotColor: "#E5484D", types: ["shelter"] },
  {
    id: "drop",
    label: "Drop-offs",
    dotColor: "#16A34A",
    types: ["collection_point", "ngo"],
  },
  {
    id: "warmth",
    label: "Hospital & Warm",
    dotColor: "#F59E0B",
    types: ["hospital", "community_center"],
  },
];

export function MapExplorerPage() {
  const { search, navigate } = useRouter();
  const { t } = useLanguage();
  const {
    places,
    stock,
    needs,
    reports,
    userCoords,
    liveWeather,
    syncGlobalLocation,
    searchGlobalCity,
  } = useAppStore();

  const urlParams = useMemo(() => new URLSearchParams(search), [search]);

  const [quickTab, setQuickTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState(() => urlParams.get("q") || "");
  const [globalSearching, setGlobalSearching] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [showHelpAreas, setShowHelpAreas] = useState(true);
  const [category, setCategory] = useState<ItemCategory | "all">("all");
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [bedsAvailableOnly, setBedsAvailableOnly] = useState(
    () => urlParams.get("beds") === "1"
  );
  const [transportOnly, setTransportOnly] = useState(false);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [sheetSnap, setSheetSnap] = useState<"peek" | "half" | "full">("peek");
  const mobileListRef = useRef<HTMLDivElement | null>(null);
  const desktopListRef = useRef<HTMLDivElement | null>(null);
  const [routeState, setRouteState] = useState<{
    placeId: string;
    coords: [number, number][];
    km: number;
    etaMin: number;
  } | null>(null);
  const [routingLoading, setRoutingLoading] = useState(false);

  useEffect(() => {
    const q = urlParams.get("q");
    if (q !== null) setSearchQuery(q);
    if (urlParams.get("beds") === "1") setBedsAvailableOnly(true);
  }, [urlParams]);

  const refCoords = userCoords || AHMEDABAD_CENTER;

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      toast.info("Using current center for distances.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void syncGlobalLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        toast.success("Showing shelters & hubs nearest to you.");
      },
      () => {
        toast.info("Allow location access or search any city globally above.");
      },
      { timeout: 6000 }
    );
  };

  const handleSearchCityGlobally = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) return;
    setGlobalSearching(true);
    try {
      const res = await searchGlobalCity(q);
      if (res) {
        setSelectedPlaceId(null);
        setRouteState(null);
        setSearchQuery("");
        toast.success(`Showing relief hubs near ${res.cityLabel}`);
      } else {
        toast.error(`Could not locate "${q}". Try a city or landmark name.`);
      }
    } finally {
      setGlobalSearching(false);
    }
  };

  const activeTypes =
    QUICK_CHIPS.find((q) => q.id === quickTab)?.types || null;

  const filteredPlaces = useMemo(() => {
    const verified = places.filter((p) => p.verified);

    const mapped = verified
      .filter((p) => {
        if (activeTypes && !activeTypes.includes(p.type)) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          if (
            !p.name.toLowerCase().includes(q) &&
            !p.area.toLowerCase().includes(q) &&
            !p.address.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        if (openNowOnly && !isPlaceOpenNow(p)) return false;
        if (bedsAvailableOnly && (p.bedsAvailable ?? 0) <= 0) return false;
        if (transportOnly && !p.transportAvailable) return false;
        if (urgentOnly) {
          const hasUrgent = needs.some(
            (n) =>
              n.placeId === p.id &&
              n.priority === "urgent" &&
              n.quantityFulfilled < n.quantityNeeded
          );
          if (!hasUrgent) return false;
        }
        if (category !== "all") {
          const hasStock = stock.some(
            (s) => s.placeId === p.id && s.category === category && s.quantity > 0
          );
          const hasNeed = needs.some(
            (n) =>
              n.placeId === p.id &&
              n.category === category &&
              n.quantityFulfilled < n.quantityNeeded
          );
          if (!hasStock && !hasNeed) return false;
        }
        return true;
      })
      .map((place) => ({
        place,
        distanceKm: haversineKm(
          refCoords.lat,
          refCoords.lng,
          place.lat,
          place.lng
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    // When user is outside Ahmedabad and nearby OSM hubs exist, show nearby regional places first
    const localNearby = mapped.filter((item) => item.distanceKm <= 80);
    return localNearby.length > 0 ? localNearby : mapped;
  }, [
    places,
    stock,
    needs,
    activeTypes,
    searchQuery,
    openNowOnly,
    bedsAvailableOnly,
    transportOnly,
    urgentOnly,
    category,
    refCoords,
  ]);

  useEffect(() => {
    if (!selectedPlaceId) return;
    [mobileListRef.current, desktopListRef.current].forEach((container) => {
      const target = container?.querySelector<HTMLElement>(
        `[data-place-id="${selectedPlaceId}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }, [selectedPlaceId]);

  const cycleSnap = () => {
    setSheetSnap((prev) =>
      prev === "peek" ? "half" : prev === "half" ? "full" : "peek"
    );
  };

  const sheetHeightClass =
    sheetSnap === "peek"
      ? "h-[35dvh]"
      : sheetSnap === "half"
      ? "h-[56dvh]"
      : "h-[86dvh]";

  const renderPlaceCards = () => {
    if (filteredPlaces.length === 0) {
      return (
        <EmptyState
          icon={<BedDouble className="w-5 h-5" strokeWidth={1.75} />}
          title="No places match here"
          description={
            searchQuery.trim()
              ? `Search "${searchQuery.trim()}" globally to load nearby shelters & hospitals there.`
              : "Try clearing a filter or locating shelters near your city."
          }
          ctaLabel={
            searchQuery.trim()
              ? globalSearching
                ? "Searching city..."
                : `Search "${searchQuery.trim()}" globally`
              : "Show All Places"
          }
          onCta={() => {
            if (searchQuery.trim()) {
              void handleSearchCityGlobally(searchQuery);
              return;
            }
            setQuickTab("all");
            setSearchQuery("");
            setCategory("all");
            setOpenNowOnly(false);
            setUrgentOnly(false);
            setBedsAvailableOnly(false);
            setTransportOnly(false);
          }}
        />
      );
    }

    return filteredPlaces.map(({ place, distanceKm }) => (
      <PlaceRow
        key={place.id}
        place={place}
        distanceKm={distanceKm}
        selected={selectedPlaceId === place.id}
        onSelect={() => setSelectedPlaceId(place.id)}
        onOpen={() => navigate(`/places/${place.id}`)}
      />
    ));
  };

  const selectedPlace = useMemo(
    () => places.find((p) => p.id === selectedPlaceId) || null,
    [places, selectedPlaceId]
  );

  const handleCompute3DRoute = async (placeId: string) => {
    const target = places.find((p) => p.id === placeId);
    if (!target) return;
    setRoutingLoading(true);
    try {
      const res = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${refCoords.lng},${refCoords.lat};${target.lng},${target.lat}?overview=full&geometries=geojson`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          routes?: Array<{
            distance: number;
            duration: number;
            geometry?: { coordinates?: [number, number][] };
          }>;
        };
        const r = data.routes?.[0];
        if (r?.geometry?.coordinates && r.geometry.coordinates.length >= 2) {
          setRouteState({
            placeId,
            coords: r.geometry.coordinates,
            km: Math.round((r.distance / 1000) * 10) / 10,
            etaMin: Math.max(2, Math.round(r.duration / 60)),
          });
          setSheetSnap("peek");
          return;
        }
      }
    } catch {
      // fallback straight corridor
    } finally {
      setRoutingLoading(false);
    }

    const straightKm =
      Math.round(
        haversineKm(refCoords.lat, refCoords.lng, target.lat, target.lng) * 10
      ) / 10;
    setRouteState({
      placeId,
      coords: [
        [refCoords.lng, refCoords.lat],
        [target.lng, target.lat],
      ],
      km: straightKm,
      etaMin: Math.max(3, Math.round(straightKm * 3.2)),
    });
    setSheetSnap("peek");
  };

  return (
    <div className="relative w-full h-[calc(100dvh-52px)] lg:h-[calc(100vh-52px)] overflow-hidden">
      {/* Full-Bleed 3D WebGL Map */}
      <ReliefLeafletMap
        places={filteredPlaces.map((f) => f.place)}
        reports={reports}
        center={refCoords}
        showHelpNeededAreas={showHelpAreas}
        selectedPlaceId={selectedPlaceId}
        routeCoords={routeState?.coords}
        heightClass="h-full"
        roundedClass="rounded-none border-0"
        onSelectPlace={(id) => setSelectedPlaceId(id)}
        onViewPlaceDetails={(id) => navigate(`/places/${id}`)}
      />

      {/* Top Floating Compact Search (40px) + Chips (30px) */}
      <div className="pointer-events-none absolute top-2.5 inset-x-3 lg:left-[404px] lg:right-4 z-20 space-y-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--line)] rounded-full h-10 pl-3.5 pr-1 shadow-[var(--shadow-soft)]">
            <Search className="w-4 h-4 text-[var(--ink-soft)] shrink-0" strokeWidth={1.75} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filteredPlaces.length === 0 && searchQuery.trim()) {
                  e.preventDefault();
                  void handleSearchCityGlobally(searchQuery);
                }
              }}
              placeholder="Search city, area or shelter..."
              className="flex-1 min-w-0 bg-transparent text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setFilterSheetOpen(true)}
              aria-label="Open more filters"
              className={`hit-44 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                openNowOnly || urgentOnly || transportOnly || category !== "all"
                  ? "bg-[var(--accent)] text-zinc-950"
                  : "bg-[#111113] dark:bg-white text-white dark:text-zinc-950"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleNearMe}
            aria-label="Sort nearest to me"
            className="hit-44 w-9 h-9 rounded-full bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--line)] shadow-[var(--shadow-soft)] flex items-center justify-center text-[var(--accent-ink)] shrink-0 active:scale-95 transition-transform"
          >
            <LocateFixed className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Single Horizontal Scroll Chips Row (30px height) */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_CHIPS.map((tab) => (
            <Chip
              key={tab.id}
              active={quickTab === tab.id}
              onClick={() => setQuickTab(tab.id)}
            >
              {tab.dotColor && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: tab.dotColor }}
                  aria-hidden="true"
                />
              )}
              {tab.label}
            </Chip>
          ))}
          <Chip
            active={bedsAvailableOnly}
            onClick={() => setBedsAvailableOnly((v) => !v)}
          >
            <BedDouble className="w-3.5 h-3.5" strokeWidth={1.75} />
            Beds Available
          </Chip>
        </div>

        {/* Compact Pin Colour Legend */}
        <div className="pointer-events-auto inline-flex items-center gap-2.5 px-2.5 py-1 rounded-full bg-[var(--surface)]/92 backdrop-blur-md border border-[var(--line)] text-[10.5px] font-medium text-[var(--ink-soft)] shadow-xs max-w-full overflow-x-auto no-scrollbar">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#E5484D]" />
            Shelter/Hospital
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
            NGO
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            Drop-off
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            Warmth
          </span>
        </div>
      </div>

      {/* Desktop Left Floating Place Panel (>= 1024px) */}
      <aside className="hidden lg:flex flex-col absolute top-3 bottom-4 left-4 w-[376px] z-20 bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--line)] rounded-[20px] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between">
          <div>
            <h1 className="text-[15px] font-bold">Verified Places</h1>
            <p className="text-[11.5px] text-[var(--ink-soft)]">
              {filteredPlaces.length} shelters &amp; hubs nearby
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80]">
            Live
          </span>
        </div>
        {selectedPlace && (
          <div className="px-3 py-2 border-b border-[var(--line)] bg-[var(--accent-soft)]/55 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">
                {formatShortPlaceName(selectedPlace.name)}
              </div>
              {routeState?.placeId === selectedPlace.id && (
                <div className="text-[11px] font-semibold tabular-nums text-[var(--accent-ink)]">
                  {routeState.km} km · ~{routeState.etaMin} min drive
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={routingLoading}
                onClick={() => handleCompute3DRoute(selectedPlace.id)}
                className="px-2.5 h-8 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Navigation className="w-3 h-3" />
                {t("routeOnMap")}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `${liveWeather?.city || "Winter"} Relief: ${selectedPlace.name} (${selectedPlace.area}). Beds open: ${selectedPlace.bedsAvailable ?? "Check"}. Location: https://maps.google.com/?q=${selectedPlace.lat},${selectedPlace.lng}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 h-8 rounded-full bg-[#16A34A] text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Share2 className="w-3 h-3" />
                WhatsApp
              </a>
            </div>
          </div>
        )}
        <div ref={desktopListRef} className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {renderPlaceCards()}
        </div>
      </aside>

      {/* Mobile Selected Shelter 3D Route & WhatsApp Floating Bar */}
      {selectedPlace && (
        <div className="lg:hidden fixed top-[122px] inset-x-3 z-20 rounded-[14px] bg-[#111113]/95 text-white border border-white/15 px-3 py-2 shadow-xl flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">
              {formatShortPlaceName(selectedPlace.name)}
            </div>
            <div className="text-[11px] text-amber-300 font-semibold tabular-nums truncate">
              {routeState?.placeId === selectedPlace.id
                ? `${routeState.km} km · ~${routeState.etaMin} min drive`
                : selectedPlace.area}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={routingLoading}
              onClick={() => handleCompute3DRoute(selectedPlace.id)}
              className="px-2.5 h-8 rounded-full bg-amber-400 text-zinc-950 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <Navigation className="w-3 h-3" />
              {t("routeOnMap")}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `${liveWeather?.city || "Winter"} Relief: ${selectedPlace.name} (${selectedPlace.area}). Location: https://maps.google.com/?q=${selectedPlace.lat},${selectedPlace.lng}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 h-8 rounded-full bg-[#16A34A] text-white text-[11px] font-bold inline-flex items-center gap-1"
            >
              <Share2 className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => {
                setSelectedPlaceId(null);
                setRouteState(null);
              }}
              aria-label="Clear selection"
              className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Compact Draggable Bottom Sheet (peek 35%, half 56%, full 86%) */}
      <motion.div
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.18}
        onDragEnd={(_, info) => {
          if (info.offset.y < -55) {
            setSheetSnap((prev) => (prev === "peek" ? "half" : "full"));
          } else if (info.offset.y > 55) {
            setSheetSnap((prev) => (prev === "full" ? "half" : "peek"));
          }
        }}
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface)] border-t border-[var(--line)] rounded-t-[20px] shadow-[0_-8px_30px_rgba(0,0,0,0.14)] flex flex-col transition-[height] duration-200 ${sheetHeightClass}`}
      >
        <button
          type="button"
          onClick={cycleSnap}
          aria-label="Toggle shelters list height"
          className="w-full pt-2 pb-1.5 px-3.5 flex flex-col items-center gap-1.5 shrink-0"
        >
          <span className="w-9 h-1 rounded-full bg-[var(--line)]" />
          <div className="w-full flex items-center justify-between text-left">
            <span className="text-[14px] font-bold">
              {filteredPlaces.length} Shelters nearby
            </span>
            <span className="text-xs font-semibold text-[var(--ink-soft)] inline-flex items-center gap-1">
              {sheetSnap === "full" ? (
                <>
                  Map <ChevronDown className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  {sheetSnap === "peek" ? "Expand" : "Full list"}{" "}
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              )}
            </span>
          </div>
        </button>

        <div ref={mobileListRef} className="flex-1 overflow-y-auto px-3 pb-24 space-y-2">
          {renderPlaceCards()}
        </div>
      </motion.div>

      {/* More Filters BottomSheet */}
      <BottomSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Places"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--ink-soft)]">
              Clothing / Blanket Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory | "all")}
              className="w-full px-3.5 h-10 text-xs border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)]"
            >
              <option value="all">Any Item</option>
              <option value="blanket">Blankets</option>
              <option value="jacket">Jackets</option>
              <option value="sweater">Sweaters</option>
              <option value="socks">Socks</option>
              <option value="shawl">Shawls</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Chip
              active={bedsAvailableOnly}
              onClick={() => setBedsAvailableOnly((v) => !v)}
            >
              Beds Open Now
            </Chip>
            <Chip active={openNowOnly} onClick={() => setOpenNowOnly((v) => !v)}>
              Open Now
            </Chip>
            <Chip active={urgentOnly} onClick={() => setUrgentOnly((v) => !v)}>
              Urgent Needs
            </Chip>
            <Chip
              active={transportOnly}
              onClick={() => setTransportOnly((v) => !v)}
            >
              Pickup Van
            </Chip>
            <Chip
              active={showHelpAreas}
              onClick={() => setShowHelpAreas((v) => !v)}
            >
              AI Help Needed Areas
            </Chip>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setQuickTab("all");
                setSearchQuery("");
                setCategory("all");
                setOpenNowOnly(false);
                setUrgentOnly(false);
                setBedsAvailableOnly(false);
                setTransportOnly(false);
                setShowHelpAreas(true);
              }}
              className="flex-1 h-10 rounded-full border border-[var(--line)] text-xs font-semibold"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setFilterSheetOpen(false)}
              className="flex-1 h-10 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
            >
              Show {filteredPlaces.length} Places
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
