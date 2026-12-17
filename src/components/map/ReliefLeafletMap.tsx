import { Compass, Layers, Minus, Plus } from "lucide-react";
import {
  AttributionControl,
  GeoJSONSource,
  LayerSpecification,
  Map as MapLibreMap,
  MapMouseEvent,
  Marker,
  Popup,
  StyleSpecification,
  setWorkerUrl,
} from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AHMEDABAD_CENTER,
  formatShortHours,
  formatShortPlaceName,
} from "../../lib/geo.ts";
import { Place, Report } from "../../types/index.ts";
import { useTheme } from "../common/ThemeContext.tsx";

setWorkerUrl(maplibreWorkerUrl);

interface ReliefLeafletMapProps {
  places?: Place[];
  reports?: Report[];
  showExactReports?: boolean;
  showHelpNeededAreas?: boolean;
  selectedPlaceId?: string | null;
  focusCoords?: { lat: number; lng: number } | null;
  center?: { lat: number; lng: number };
  zoom?: number;
  heightClass?: string;
  roundedClass?: string;
  onSelectPlace?: (placeId: string) => void;
  onViewPlaceDetails?: (placeId: string) => void;
  pickerCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  routeCoords?: [number, number][];
}

const PIN_CONFIG: Record<
  Place["type"],
  { dotColor: string; svg: string }
> = {
  shelter: {
    dotColor: "#E5484D",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>`,
  },
  ngo: {
    dotColor: "#3B82F6",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  },
  collection_point: {
    dotColor: "#16A34A",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-9"/><path d="M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.655 1.655 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z"/><path d="M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13"/></svg>`,
  },
  hospital: {
    dotColor: "#E5484D",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v4"/><path d="M14 14h-4"/><path d="M14 18h-4"/><path d="M14 8h-4"/><path d="M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2"/><path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18"/></svg>`,
  },
  community_center: {
    dotColor: "#F59E0B",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
  },
};

const HELP_ZONES_SOURCE_ID = "bcc-help-zones";
const HELP_ZONES_EXTRUDE_ID = "bcc-help-zones-extrude";
const HELP_ZONES_LINE_ID = "bcc-help-zones-line";
const ROUTE_SOURCE_ID = "bcc-rescue-route";
const ROUTE_GLOW_ID = "bcc-rescue-route-glow";
const ROUTE_CORE_ID = "bcc-rescue-route-core";

let cachedLibertyStylePromise: Promise<StyleSpecification | null> | null = null;

async function fetchLibertyBaseStyle(): Promise<StyleSpecification | null> {
  if (!cachedLibertyStylePromise) {
    cachedLibertyStylePromise = fetch("https://tiles.openfreemap.org/styles/liberty")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch OpenFreeMap style");
        return res.json() as Promise<StyleSpecification>;
      })
      .catch(() => null);
  }
  return cachedLibertyStylePromise;
}

function buildFallbackRasterStyle(mode: "night" | "day"): StyleSpecification {
  const tileUrl =
    mode === "night"
      ? "https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png"
      : "https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png";

  return {
    version: 8,
    sources: {
      "carto-base": {
        type: "raster",
        tiles: [tileUrl],
        tileSize: 256,
        attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
      },
    },
    layers: [
      {
        id: "carto-base-layer",
        type: "raster",
        source: "carto-base",
      },
    ],
  };
}

function buildThemed3DStyle(
  base: StyleSpecification | null,
  mode: "night" | "day"
): StyleSpecification {
  if (!base) {
    return buildFallbackRasterStyle(mode);
  }

  const cloned = JSON.parse(JSON.stringify(base)) as StyleSpecification;
  const isNight = mode === "night";

  cloned.light = {
    anchor: "viewport",
    color: isNight ? "#FDE68A" : "#FFFBEB",
    intensity: isNight ? 0.52 : 0.35,
    position: [1.3, 210, 42],
  };

  cloned.sky = {
    "sky-color": isNight ? "#090B12" : "#DCE7F5",
    "horizon-color": isNight ? "#22180D" : "#FEF3C7",
    "fog-color": isNight ? "#0D0F16" : "#EAEFF5",
    "sky-horizon-blend": 0.55,
    "horizon-fog-blend": 0.65,
    "atmosphere-blend": 0.85,
  };

  cloned.layers = cloned.layers.map((layer) => {
    const id = layer.id;
    const paint = (layer.paint || {}) as Record<string, unknown>;

    if (layer.type === "background") {
      return {
        ...layer,
        paint: {
          ...paint,
          "background-color": isNight ? "#0A0B0F" : "#EDF0F5",
        },
      } as LayerSpecification;
    }

    if (id.includes("water") && layer.type === "fill") {
      return {
        ...layer,
        paint: {
          ...paint,
          "fill-color": isNight ? "#0B192E" : "#BAE6FD",
        },
      } as LayerSpecification;
    }

    if (id.includes("waterway") && layer.type === "line") {
      return {
        ...layer,
        paint: {
          ...paint,
          "line-color": isNight ? "#0F2340" : "#93C5FD",
        },
      } as LayerSpecification;
    }

    if (id.includes("park") && layer.type === "fill") {
      return {
        ...layer,
        paint: {
          ...paint,
          "fill-color": isNight ? "#0E1B16" : "#DCFCE7",
        },
      } as LayerSpecification;
    }

    if (
      (id.includes("landcover") || id.includes("landuse")) &&
      layer.type === "fill"
    ) {
      return {
        ...layer,
        paint: {
          ...paint,
          "fill-color": isNight ? "#101218" : "#E5E9F0",
          "fill-opacity": isNight ? 0.65 : 0.55,
        },
      } as LayerSpecification;
    }

    if (id === "building" && layer.type === "fill") {
      return {
        ...layer,
        paint: {
          ...paint,
          "fill-color": isNight ? "#161922" : "#E2E5ED",
          "fill-outline-color": isNight ? "#222736" : "#CBD2E0",
        },
      } as LayerSpecification;
    }

    if (id === "building-3d" && layer.type === "fill-extrusion") {
      return {
        ...layer,
        minzoom: 12,
        paint: {
          ...paint,
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-height": [
            "*",
            ["coalesce", ["get", "render_height"], 10],
            1.28,
          ],
          "fill-extrusion-color": isNight
            ? [
                "interpolate",
                ["linear"],
                ["coalesce", ["get", "render_height"], 10],
                0,
                "#181B24",
                18,
                "#232838",
                45,
                "#333C54",
                90,
                "#434E6E",
              ]
            : [
                "interpolate",
                ["linear"],
                ["coalesce", ["get", "render_height"], 10],
                0,
                "#E6E9F0",
                18,
                "#D5DAE6",
                45,
                "#C2C9D9",
                90,
                "#AEB8CC",
              ],
          "fill-extrusion-opacity": isNight ? 0.92 : 0.88,
          "fill-extrusion-vertical-gradient": true,
        },
      } as LayerSpecification;
    }

    if (layer.type === "line" && id.startsWith("road_")) {
      const isCasing = id.includes("casing");
      const isMajor =
        id.includes("motorway") ||
        id.includes("trunk") ||
        id.includes("primary");
      const isSecondary = id.includes("secondary") || id.includes("tertiary");

      if (isNight) {
        return {
          ...layer,
          paint: {
            ...paint,
            "line-color": isCasing
              ? isMajor
                ? "#3B280D"
                : "#0D0F14"
              : isMajor
              ? "#F59E0B"
              : isSecondary
              ? "#2E3446"
              : "#1D212D",
            "line-opacity": isMajor && !isCasing ? 0.78 : 0.9,
          },
        } as LayerSpecification;
      } else {
        return {
          ...layer,
          paint: {
            ...paint,
            "line-color": isCasing
              ? isMajor
                ? "#D97706"
                : "#CBD5E1"
              : isMajor
              ? "#FEF3C7"
              : "#FFFFFF",
          },
        } as LayerSpecification;
      }
    }

    if (layer.type === "symbol") {
      return {
        ...layer,
        paint: {
          ...paint,
          "text-color": isNight ? "#E5E7EB" : "#18181B",
          "text-halo-color": isNight ? "#0A0B0F" : "#FFFFFF",
          "text-halo-width": 1.6,
        },
      } as LayerSpecification;
    }

    return layer;
  });

  return cloned;
}

function createCirclePolygon(
  lat: number,
  lng: number,
  radiusMeters = 380,
  steps = 36
): [number, number][] {
  const coords: [number, number][] = [];
  const earthRadius = 6378137;
  const latRad = (lat * Math.PI) / 180;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const dLat = (radiusMeters * Math.cos(angle)) / earthRadius;
    const dLng =
      (radiusMeters * Math.sin(angle)) / (earthRadius * Math.cos(latRad));
    coords.push([
      lng + (dLng * 180) / Math.PI,
      lat + (dLat * 180) / Math.PI,
    ]);
  }
  return coords;
}

interface HelpZoneFeature {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: {
    type: "Polygon";
    coordinates: [number, number][][];
  };
}

interface HelpZoneCollection {
  type: "FeatureCollection";
  features: HelpZoneFeature[];
}

function buildHelpZonesGeoJson(
  reports: Report[],
  showHelpNeededAreas: boolean
): HelpZoneCollection {
  if (!showHelpNeededAreas) {
    return { type: "FeatureCollection", features: [] };
  }

  const features: HelpZoneFeature[] = [];
  for (const report of reports) {
    if (report.status === "resolved" || !report.aiFlaggedHelpNeededArea) {
      continue;
    }
    features.push({
      type: "Feature",
      properties: {
        id: report.id,
        approxArea: report.approxArea,
        peopleCount: report.peopleCount,
        needs: report.needs.join(", "),
        aiReason: report.aiReason || "",
        needsMedicalHelp: Boolean(report.needsMedicalHelp),
        zoneColor: report.needsMedicalHelp ? "#E5484D" : "#F59E0B",
      },
      geometry: {
        type: "Polygon",
        coordinates: [createCirclePolygon(report.lat, report.lng, 380)],
      },
    });
  }

  return { type: "FeatureCollection", features };
}

function createPlaceMarkerEl(place: Place, isSelected: boolean): HTMLElement {
  const cfg = PIN_CONFIG[place.type];
  const size = isSelected ? 35 : 30;

  const wrapper = document.createElement("div");
  wrapper.style.cssText =
    "position:relative;display:flex;flex-direction:column;align-items:center;cursor:pointer;user-select:none;";

  const halo = isSelected
    ? `<span class="bcc-beacon-pulse" style="position:absolute;bottom:0;left:50%;width:20px;height:20px;border-radius:9999px;background:rgba(245,158,11,0.45);pointer-events:none;"></span>`
    : "";

  const shadowRing = isSelected
    ? "box-shadow:0 0 0 3px rgba(245,158,11,0.55), 0 8px 18px rgba(0,0,0,0.45);"
    : "box-shadow:0 6px 14px rgba(0,0,0,0.36);";

  wrapper.innerHTML = `
    <div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:#111113;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;${shadowRing}transition:transform 0.16s ease;">
      ${cfg.svg}
      <span style="position:absolute;bottom:-3px;right:-2px;width:9px;height:9px;border-radius:9999px;background:${cfg.dotColor};border:1.5px solid #FFFFFF;"></span>
    </div>
    <div style="width:2px;height:9px;background:linear-gradient(to bottom, #FFFFFF, rgba(255,255,255,0.25));box-shadow:0 2px 4px rgba(0,0,0,0.4);"></div>
    <div style="position:relative;width:8px;height:4px;border-radius:9999px;background:${
      isSelected ? "#F59E0B" : "rgba(17,17,19,0.65)"
    };border:1px solid rgba(255,255,255,0.75);">
      ${halo}
    </div>
  `;

  return wrapper;
}

function createClusterMarkerEl(count: number): HTMLElement {
  const size = count >= 10 ? 38 : 34;
  const wrapper = document.createElement("div");
  wrapper.style.cssText = `width:${size}px;height:${size}px;border-radius:9999px;background:#111113;color:#FFFFFF;border:2.5px solid #FFFFFF;box-shadow:0 6px 16px rgba(0,0,0,0.42);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;cursor:pointer;user-select:none;`;
  wrapper.textContent = String(count);
  return wrapper;
}

function createReportMarkerEl(report: Report): HTMLElement {
  const color = report.needsMedicalHelp ? "#E5484D" : "#F59E0B";
  const wrapper = document.createElement("div");
  wrapper.style.cssText =
    "position:relative;display:flex;flex-direction:column;align-items:center;cursor:pointer;user-select:none;";
  wrapper.innerHTML = `
    <div style="width:30px;height:30px;border-radius:9999px;background:${color};color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;box-shadow:0 8px 18px rgba(0,0,0,0.42);">!</div>
    <div style="width:2px;height:10px;background:${color};"></div>
    <div style="position:relative;width:10px;height:5px;border-radius:9999px;background:${color};">
      <span class="bcc-beacon-pulse" style="position:absolute;top:50%;left:50%;width:22px;height:22px;border-radius:9999px;background:${color};opacity:0.45;pointer-events:none;"></span>
    </div>
  `;
  return wrapper;
}

function createPickerMarkerEl(): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.style.cssText =
    "position:relative;display:flex;flex-direction:column;align-items:center;cursor:grab;user-select:none;";
  wrapper.innerHTML = `
    <div style="width:36px;height:36px;border-radius:9999px;background:#111113;border:3px solid #F59E0B;box-shadow:0 10px 24px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;">
      <div style="width:11px;height:11px;border-radius:9999px;background:#F59E0B;"></div>
    </div>
    <div style="width:2.5px;height:12px;background:#F59E0B;"></div>
    <div style="position:relative;width:12px;height:6px;border-radius:9999px;background:#F59E0B;">
      <span class="bcc-beacon-pulse" style="position:absolute;top:50%;left:50%;width:26px;height:26px;border-radius:9999px;background:rgba(245,158,11,0.5);pointer-events:none;"></span>
    </div>
  `;
  return wrapper;
}

export function ReliefLeafletMap({
  places = [],
  reports = [],
  showExactReports = false,
  showHelpNeededAreas = false,
  selectedPlaceId,
  focusCoords,
  center = AHMEDABAD_CENTER,
  zoom = 12,
  heightClass = "h-[540px]",
  roundedClass = "rounded-[24px] border border-[var(--line)]",
  onSelectPlace,
  onViewPlaceDetails,
  pickerCoords,
  onPickCoords,
  routeCoords,
}: ReliefLeafletMapProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const markerMapRef = useRef<Map<string, { marker: Marker; popup: Popup }>>(
    new Map()
  );
  const pickerMarkerRef = useRef<Marker | null>(null);
  const activePopupRef = useRef<Popup | null>(null);
  const styleLoadedRef = useRef(false);
  const reportsRef = useRef(reports);
  const showHelpZonesRef = useRef(showHelpNeededAreas);
  const routeCoordsRef = useRef(routeCoords);
  const prevCenterRef = useRef(center);

  reportsRef.current = reports;
  showHelpZonesRef.current = showHelpNeededAreas;
  routeCoordsRef.current = routeCoords;

  const [is3D, setIs3D] = useState(true);
  const [bearing, setBearing] = useState(0);
  const [layersOpen, setLayersOpen] = useState(false);
  const [clusterTick, setClusterTick] = useState(0);
  const [mapModeOverride, setMapModeOverride] = useState<"night" | "day" | null>(
    null
  );

  const effectiveMapMode: "night" | "day" =
    mapModeOverride ?? (theme === "dark" ? "night" : "day");

  const ensureHelpZoneLayers = useCallback(
    (map: MapLibreMap, currentReports: Report[], showZones: boolean) => {
      const data = buildHelpZonesGeoJson(currentReports, showZones);
      const existingSource = map.getSource(HELP_ZONES_SOURCE_ID) as
        | GeoJSONSource
        | undefined;

      if (existingSource) {
        existingSource.setData(data);
        return;
      }

      map.addSource(HELP_ZONES_SOURCE_ID, {
        type: "geojson",
        data,
      });

      map.addLayer({
        id: HELP_ZONES_EXTRUDE_ID,
        type: "fill-extrusion",
        source: HELP_ZONES_SOURCE_ID,
        paint: {
          "fill-extrusion-color": ["get", "zoneColor"],
          "fill-extrusion-height": 34,
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.24,
        },
      });

      map.addLayer({
        id: HELP_ZONES_LINE_ID,
        type: "line",
        source: HELP_ZONES_SOURCE_ID,
        paint: {
          "line-color": ["get", "zoneColor"],
          "line-width": 2.5,
          "line-opacity": 0.85,
        },
      });

      map.on("click", HELP_ZONES_EXTRUDE_ID, (e) => {
        const feat = e.features?.[0];
        if (!feat || !feat.properties) return;
        const p = feat.properties as Record<string, unknown>;
        const isMed = p.needsMedicalHelp === true || p.needsMedicalHelp === "true";
        activePopupRef.current?.remove();
        const popup = new Popup({ offset: 14, maxWidth: "260px" })
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="min-width:190px;">
              <div style="font-size:11px;font-weight:700;color:${
                isMed ? "#E5484D" : "#B45309"
              };">AI-VERIFIED HELP NEEDED AREA</div>
              <div style="font-size:13px;font-weight:700;margin-top:2px;">${String(
                p.approxArea || ""
              )}</div>
              <div style="font-size:12px;opacity:0.8;margin-top:4px;">${String(
                p.peopleCount || ""
              )} people · ${String(p.needs || "")}</div>
              ${
                p.aiReason
                  ? `<div style="font-size:11px;opacity:0.75;margin-top:4px;">${String(
                      p.aiReason
                    )}</div>`
                  : ""
              }
            </div>`
          )
          .addTo(map);
        activePopupRef.current = popup;
      });

      map.on("mouseenter", HELP_ZONES_EXTRUDE_ID, () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", HELP_ZONES_EXTRUDE_ID, () => {
        map.getCanvas().style.cursor = "";
      });
    },
    []
  );

  // Initialize MapLibre GL 3D WebGL Map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let cancelled = false;
    const initialZoom = zoom <= 11.5 ? 12.2 : Math.max(zoom, 13.0);

    const map = new MapLibreMap({
      container: containerRef.current,
      style: buildFallbackRasterStyle(effectiveMapMode),
      center: [center.lng, center.lat],
      zoom: initialZoom,
      pitch: 52,
      bearing: 0,
      maxPitch: 75,
      canvasContextAttributes: { antialias: true },
      attributionControl: false,
    });

    map.addControl(
      new AttributionControl({ compact: true }),
      "bottom-left"
    );

    map.on("rotate", () => {
      setBearing(Math.round(map.getBearing()));
    });

    map.on("zoomend", () => {
      setClusterTick((t) => t + 1);
    });

    map.on("style.load", () => {
      styleLoadedRef.current = true;
      ensureHelpZoneLayers(map, reportsRef.current, showHelpZonesRef.current);
      const pts = routeCoordsRef.current || [];
      const routeFeature = {
        type: "FeatureCollection" as const,
        features:
          pts.length >= 2
            ? [
                {
                  type: "Feature" as const,
                  properties: {},
                  geometry: { type: "LineString" as const, coordinates: pts },
                },
              ]
            : [],
      };
      if (!map.getSource(ROUTE_SOURCE_ID)) {
        map.addSource(ROUTE_SOURCE_ID, {
          type: "geojson",
          data: routeFeature,
        });
        map.addLayer({
          id: ROUTE_GLOW_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#F59E0B",
            "line-width": 10,
            "line-opacity": 0.28,
            "line-blur": 4,
          },
        });
        map.addLayer({
          id: ROUTE_CORE_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#FBBF24",
            "line-width": 4,
            "line-opacity": 0.95,
          },
        });
      }
    });

    mapRef.current = map;

    // Upgrade asynchronously to rich OpenFreeMap 3D buildings vector style
    fetchLibertyBaseStyle().then((baseStyle) => {
      if (cancelled || !baseStyle || !mapRef.current) return;
      const styled = buildThemed3DStyle(baseStyle, effectiveMapMode);
      styleLoadedRef.current = false;
      map.setStyle(styled);
    });

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      markerMapRef.current.clear();
      pickerMarkerRef.current?.remove();
      pickerMarkerRef.current = null;
      activePopupRef.current?.remove();
      activePopupRef.current = null;
      map.remove();
      mapRef.current = null;
      styleLoadedRef.current = false;
    };
  }, []);

  // Dynamically re-skin 3D map when Light/Dark theme or manual Night/Day override changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;

    fetchLibertyBaseStyle().then((baseStyle) => {
      if (cancelled || !mapRef.current) return;
      const styled = buildThemed3DStyle(baseStyle, effectiveMapMode);
      styleLoadedRef.current = false;
      map.setStyle(styled);
    });

    return () => {
      cancelled = true;
    };
  }, [effectiveMapMode]);

  // Sync 3D Help-Needed GeoJSON zone columns when reports or toggle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    ensureHelpZoneLayers(map, reports, showHelpNeededAreas);
  }, [reports, showHelpNeededAreas, ensureHelpZoneLayers]);

  // Sync glowing 3D rescue route corridor
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    const src = map.getSource(ROUTE_SOURCE_ID) as GeoJSONSource | undefined;
    if (!src) return;
    const pts = routeCoords || [];
    src.setData({
      type: "FeatureCollection",
      features:
        pts.length >= 2
          ? [
              {
                type: "Feature",
                properties: {},
                geometry: { type: "LineString", coordinates: pts },
              },
            ]
          : [],
    });
  }, [routeCoords]);

  // Map click handler for Spot & Pin location picking
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPickCoords) return;

    const handleClick = (e: MapMouseEvent) => {
      onPickCoords({
        lat: Math.round(e.lngLat.lat * 100000) / 100000,
        lng: Math.round(e.lngLat.lng * 100000) / 100000,
      });
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [onPickCoords]);

  // Render Place & Report 3D Floating Markers with Screen-Space Clustering on Zoom Out
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    markerMapRef.current.clear();

    const currentZoom = map.getZoom();
    const shouldCluster = currentZoom < 14.3 && places.length > 1;
    const clusters: { items: Place[]; x: number; y: number }[] = [];

    if (shouldCluster) {
      const radiusPx = 42;
      for (const place of places) {
        if (place.id === selectedPlaceId) {
          clusters.push({ items: [place], x: -99999, y: -99999 });
          continue;
        }
        const pt = map.project([place.lng, place.lat]);
        const target = clusters.find(
          (c) =>
            c.items[0]?.id !== selectedPlaceId &&
            Math.hypot(c.x - pt.x, c.y - pt.y) < radiusPx
        );
        if (target) {
          const n = target.items.length;
          target.x = (target.x * n + pt.x) / (n + 1);
          target.y = (target.y * n + pt.y) / (n + 1);
          target.items.push(place);
        } else {
          clusters.push({ items: [place], x: pt.x, y: pt.y });
        }
      }
    } else {
      for (const place of places) {
        clusters.push({ items: [place], x: 0, y: 0 });
      }
    }

    for (const cluster of clusters) {
      if (cluster.items.length > 1) {
        const avgLng =
          cluster.items.reduce((sum, p) => sum + p.lng, 0) / cluster.items.length;
        const avgLat =
          cluster.items.reduce((sum, p) => sum + p.lat, 0) / cluster.items.length;
        const el = createClusterMarkerEl(cluster.items.length);
        const clusterMarker = new Marker({
          element: el,
          anchor: "center",
        })
          .setLngLat([avgLng, avgLat])
          .addTo(map);

        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          map.easeTo({
            center: [avgLng, avgLat],
            zoom: Math.min(15.6, Math.max(14.5, map.getZoom() + 1.8)),
            duration: 420,
          });
        });

        markersRef.current.push(clusterMarker);
        continue;
      }

      const place = cluster.items[0];
      const el = createPlaceMarkerEl(place, place.id === selectedPlaceId);

      const bedsLine =
        place.bedsTotal !== undefined
          ? `<div style="margin-top:4px;font-size:12px;color:${
              (place.bedsAvailable ?? 0) > 0 ? "#16A34A" : "#6B6F76"
            };font-weight:600;">${
              (place.bedsAvailable ?? 0) > 0
                ? `${place.bedsAvailable}/${place.bedsTotal} beds open`
                : `Full (0/${place.bedsTotal} beds)`
            }${place.transportAvailable ? " · Van" : ""}</div>`
          : "";

      const popupEl = document.createElement("div");
      popupEl.style.minWidth = "200px";
      popupEl.innerHTML = `
        <div style="font-size:10.5px;text-transform:uppercase;letter-spacing:0.04em;opacity:0.7;font-weight:600;">${place.type.replace(
          "_",
          " "
        )} · ${place.area}</div>
        <div style="font-size:13.5px;font-weight:700;margin-top:2px;">${formatShortPlaceName(
          place.name
        )}</div>
        <div style="font-size:11.5px;opacity:0.8;margin-top:3px;">${formatShortHours(
          place
        )}</div>
        ${bedsLine}
      `;

      if (onViewPlaceDetails) {
        const btn = document.createElement("button");
        btn.textContent = "Open details";
        btn.style.cssText =
          "margin-top:8px;width:100%;padding:7px 12px;background:#F59E0B;color:#111113;border:none;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;";
        btn.onclick = () => onViewPlaceDetails(place.id);
        popupEl.appendChild(btn);
      }

      const popup = new Popup({
        offset: 28,
        maxWidth: "250px",
      }).setDOMContent(popupEl);

      const marker = new Marker({
        element: el,
        anchor: "bottom",
      })
        .setLngLat([place.lng, place.lat])
        .setPopup(popup)
        .addTo(map);

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        activePopupRef.current?.remove();
        activePopupRef.current = popup;
        onSelectPlace?.(place.id);
      });

      markersRef.current.push(marker);
      markerMapRef.current.set(place.id, { marker, popup });
    }

    if (showExactReports) {
      for (const report of reports) {
        if (report.status === "resolved") continue;
        const el = createReportMarkerEl(report);
        const popup = new Popup({
          offset: 24,
          maxWidth: "250px",
        }).setHTML(
          `<div style="min-width:190px;">
            <div style="font-size:11px;font-weight:700;color:${
              report.needsMedicalHelp ? "#E5484D" : "#B45309"
            };">${
            report.aiFlaggedHelpNeededArea
              ? "AI-VERIFIED HELP NEEDED AREA"
              : report.needsMedicalHelp
              ? "URGENT MEDICAL REPORT"
              : "SPOT & PIN REPORT"
          }</div>
            <div style="font-size:13px;font-weight:700;margin-top:2px;">${
              report.approxArea
            }</div>
            <div style="font-size:12px;opacity:0.8;margin-top:4px;">${
              report.peopleCount
            } people · ${report.needs.join(", ")}</div>
          </div>`
        );

        const marker = new Marker({
          element: el,
          anchor: "bottom",
        })
          .setLngLat([report.lng, report.lat])
          .setPopup(popup)
          .addTo(map);

        markersRef.current.push(marker);
      }
    }
  }, [
    places,
    reports,
    showExactReports,
    selectedPlaceId,
    clusterTick,
    onSelectPlace,
    onViewPlaceDetails,
  ]);

  // Draggable 3D Picker Pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!pickerCoords) {
      pickerMarkerRef.current?.remove();
      pickerMarkerRef.current = null;
      return;
    }

    if (!pickerMarkerRef.current) {
      const m = new Marker({
        element: createPickerMarkerEl(),
        anchor: "bottom",
        draggable: Boolean(onPickCoords),
      })
        .setLngLat([pickerCoords.lng, pickerCoords.lat])
        .addTo(map);

      if (onPickCoords) {
        m.on("dragend", () => {
          const pos = m.getLngLat();
          onPickCoords({
            lat: Math.round(pos.lat * 100000) / 100000,
            lng: Math.round(pos.lng * 100000) / 100000,
          });
        });
      }
      pickerMarkerRef.current = m;
    } else {
      pickerMarkerRef.current.setLngLat([pickerCoords.lng, pickerCoords.lat]);
    }
  }, [pickerCoords, onPickCoords]);

  // Smooth GTA-style 3D Fly-To on place selection
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlaceId) return;

    const target = places.find((p) => p.id === selectedPlaceId);
    if (!target) return;

    map.flyTo({
      center: [target.lng, target.lat],
      zoom: 15.6,
      pitch: is3D ? 60 : 0,
      speed: 1.2,
      curve: 1.35,
      essential: true,
    });

    const entry = markerMapRef.current.get(target.id);
    if (entry) {
      if (activePopupRef.current && activePopupRef.current !== entry.popup) {
        activePopupRef.current.remove();
      }
      if (!entry.popup.isOpen()) {
        entry.marker.togglePopup();
      }
      activePopupRef.current = entry.popup;
    }
  }, [selectedPlaceId, places, is3D]);

  // Fly to focusCoords
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.flyTo({
      center: [focusCoords.lng, focusCoords.lat],
      zoom: 15.2,
      pitch: is3D ? 58 : 0,
      speed: 1.15,
      essential: true,
    });
  }, [focusCoords, is3D]);

  // Smoothly pan/fly when global user center updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || selectedPlaceId || focusCoords) return;
    const prev = prevCenterRef.current;
    const moved =
      Math.abs(center.lat - prev.lat) > 0.002 ||
      Math.abs(center.lng - prev.lng) > 0.002;
    if (!moved) return;
    prevCenterRef.current = center;
    map.flyTo({
      center: [center.lng, center.lat],
      zoom: 12.6,
      pitch: is3D ? 52 : 0,
      speed: 1.35,
      essential: true,
    });
  }, [center.lat, center.lng, selectedPlaceId, focusCoords, is3D]);

  const handleToggle3D = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3D;
    setIs3D(next);
    map.easeTo({
      pitch: next ? 58 : 0,
      bearing: next ? (bearing === 0 ? -18 : bearing) : 0,
      duration: 550,
    });
  };

  const handleResetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      bearing: 0,
      duration: 450,
    });
  };

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      zoom: Math.max(10, Math.min(18.5, map.getZoom() + delta)),
      duration: 280,
    });
  };

  const isFullBleed = heightClass === "h-full";
  const isRotated = Math.abs(bearing) > 3;

  return (
    <div
      className={`relative w-full ${heightClass} ${roundedClass} overflow-hidden bg-[#0B0B0D]`}
    >
      <div
        ref={containerRef}
        className="w-full h-full"
        aria-label="Ahmedabad winter relief interactive 3D map"
      />

      {/* Compact Single Layers Button + Conditional Compass (only when rotated) */}
      <div
        className={`pointer-events-auto absolute z-20 flex flex-col items-end gap-1.5 ${
          isFullBleed
            ? "top-[122px] right-3 lg:top-auto lg:bottom-5 lg:right-5"
            : "bottom-3 right-3"
        }`}
      >
        <div className="relative flex flex-col items-end gap-1.5">
          {layersOpen && (
            <div className="rounded-2xl bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--line)] shadow-xl p-1.5 space-y-1 min-w-[126px]">
              <button
                type="button"
                onClick={() => {
                  handleToggle3D();
                  setLayersOpen(false);
                }}
                className="w-full px-2.5 h-8 rounded-xl text-left text-xs font-semibold flex items-center justify-between hover:bg-[var(--surface-subtle)]"
              >
                <span>Building View</span>
                <span className="text-[var(--accent-ink)] font-bold">
                  {is3D ? "3D" : "2D"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMapModeOverride((prev) =>
                    (prev ?? (theme === "dark" ? "night" : "day")) === "night"
                      ? "day"
                      : "night"
                  );
                  setLayersOpen(false);
                }}
                className="w-full px-2.5 h-8 rounded-xl text-left text-xs font-semibold flex items-center justify-between hover:bg-[var(--surface-subtle)]"
              >
                <span>Map Style</span>
                <span className="text-[var(--accent-ink)] font-bold">
                  {effectiveMapMode === "night" ? "Night" : "Day"}
                </span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setLayersOpen((v) => !v)}
            aria-label="Map layers and 3D style"
            title="Map layers"
            className={`hit-44 w-9 h-9 rounded-full backdrop-blur-md border shadow-[var(--shadow-soft)] flex items-center justify-center transition-colors ${
              layersOpen
                ? "bg-[#111113] dark:bg-white text-white dark:text-zinc-950 border-transparent"
                : "bg-[var(--surface)]/95 text-[var(--ink)] border-[var(--line)]"
            }`}
          >
            <Layers className="w-4 h-4" strokeWidth={1.75} />
          </button>

          {isRotated && (
            <button
              type="button"
              onClick={handleResetNorth}
              aria-label="Reset map orientation to North"
              title="Reset North"
              className="hit-44 w-9 h-9 rounded-full bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--line)] shadow-[var(--shadow-soft)] flex items-center justify-center text-[var(--ink)] transition-transform"
            >
              <Compass
                className="w-4 h-4 transition-transform duration-200"
                style={{ transform: `rotate(${-bearing}deg)` }}
                strokeWidth={1.75}
              />
            </button>
          )}
        </div>

        <div className="hidden sm:flex flex-col rounded-2xl bg-[var(--surface)]/92 backdrop-blur-md border border-[var(--line)] shadow-[var(--shadow-soft)] overflow-hidden">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="Zoom in"
            className="w-9 h-8 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <div className="h-px bg-[var(--line)]" />
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="Zoom out"
            className="w-9 h-8 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <Minus className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
}
