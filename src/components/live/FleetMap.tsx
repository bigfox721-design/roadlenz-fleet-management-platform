import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Circle, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import {
  Crosshair,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
} from "lucide-react";
import type { Map as LeafletMap } from "leaflet";
import { useFleet } from "@/context/FleetContext";
import { CHENNAI_CENTER, CHENNAI_ZOOM, GEOFENCES } from "@/data/vehicles";
import { PLACES } from "@/data/roadNetwork";
import { trailPoints } from "@/data/vehicleDetails";
import { fmtInt } from "@/lib/format";
import { STATUS_META, STATUS_ORDER } from "@/lib/status";
import type { Vehicle } from "@/types/fleet";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export interface MapLayers {
  markers: boolean;
  labels: boolean;
  localities: boolean;
  geofences: boolean;
  history: boolean;
}

/** Vehicle the floating card should follow, with its current coordinates. */
export interface MapAnchor {
  plate: string;
  lat: number;
  lng: number;
}

/** Pixel position of the anchor marker inside the map container. */
interface AnchorPoint {
  plate: string;
  x: number;
  y: number;
}

export const DEFAULT_LAYERS: MapLayers = { markers: true, labels: true, localities: true, geofences: false, history: false };

type MapType = "map" | "satellite";

const LABEL_MIN_ZOOM = 13;

/* ---------- Map internals ---------- */

function MapController({ target, flyId, follow }: { target: Vehicle | null; flyId: number; follow: boolean }) {
  const map = useMap();
  const lastFly = useRef(0);
  const flyTarget = useRef(target);
  flyTarget.current = target;

  useEffect(() => {
    if (!flyTarget.current || flyId === lastFly.current) return;
    lastFly.current = flyId;
    map.flyTo([flyTarget.current.lat, flyTarget.current.lng], Math.max(map.getZoom(), 14), { duration: 0.8 });
  }, [flyId, map]);

  useEffect(() => {
    if (follow && target) map.panTo([target.lat, target.lng], { animate: true, duration: 0.5 });
  }, [follow, target, map]);

  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);

  return null;
}

function ZoomTracker({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()) });
  return null;
}

const localityIcon = (name: string) =>
  L.divIcon({ className: "rl-icon", iconSize: [0, 0], iconAnchor: [0, 0], html: `<div class="rl-locality">${name}</div>` });

/* Every place in the road network can host a vehicle, so label them all —
   otherwise most markers would sit on an unlabelled piece of map. */
const LOCALITY_ICONS = PLACES.map((l) => ({ name: l.name, lat: l.lat, lng: l.lng, icon: localityIcon(l.name) }));

interface VehicleMarkerProps {
  vehicle: Vehicle;
  selected: boolean;
  showLabel: boolean;
  onSelect: (plate: string) => void;
}

const VehicleMarker = memo(function VehicleMarker({ vehicle, selected, showLabel, onSelect }: VehicleMarkerProps) {
  const icon = useMemo(() => {
    const label = showLabel || selected ? `<span class="rl-label">${vehicle.plate}</span>` : "";
    return L.divIcon({
      className: "rl-icon",
      iconSize: [14, 14],
      iconAnchor: [7, 7],
      html: `<div class="rl-marker${selected ? " is-selected" : ""}" style="--c:${STATUS_META[vehicle.status].hex}"><span class="rl-dot"></span>${label}</div>`,
    });
  }, [vehicle.plate, vehicle.status, selected, showLabel]);

  return (
    <Marker
      position={[vehicle.lat, vehicle.lng]}
      icon={icon}
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{ click: () => onSelect(vehicle.plate) }}
    />
  );
});

/* ---------- Public component ---------- */

const LAYER_LABELS: { key: keyof MapLayers; label: string }[] = [
  { key: "markers", label: "Vehicle markers" },
  { key: "labels", label: "Registration labels" },
  { key: "localities", label: "Chennai localities" },
  { key: "geofences", label: "Geofences (simulated)" },
  { key: "history", label: "Location history (selected)" },
];

interface FleetMapProps {
  vehicles: Vehicle[];
  selected: Vehicle | null;
  layers: MapLayers;
  onLayersChange: (layers: MapLayers) => void;
  trackOn: boolean;
  onSelect: (plate: string) => void;
  /** Floating overlay (selected-vehicle card) rendered on top of the map. */
  overlay?: ReactNode;
  /** Vehicle the overlay should stay attached to; `null` hides it. */
  anchor?: MapAnchor | null;
  /** Increment to re-centre the map on the current selection. */
  recenterKey?: number;
}

/** Keeps the floating card attached to its vehicle as the map is panned/zoomed. */
function AnchorTracker({ anchor, onAnchorChange }: { anchor: MapAnchor | null; onAnchorChange?: (a: AnchorPoint | null) => void }) {
  const map = useMap();
  const callback = useRef(onAnchorChange);
  callback.current = onAnchorChange;

  useEffect(() => {
    if (!anchor || !callback.current) return;
    const pin = L.latLng(anchor.lat, anchor.lng);

    const sync = () => {
      const point = map.latLngToContainerPoint(pin);
      callback.current?.({
        plate: anchor.plate,
        x: Math.round(point.x * 10) / 10,
        y: Math.round(point.y * 10) / 10,
      });
    };

    sync();
    map.on("move zoom resize", sync);
    return () => {
      map.off("move zoom resize", sync);
    };
  }, [map, anchor?.plate, anchor?.lat, anchor?.lng]);

  return null;
}

export function FleetMap({
  vehicles,
  selected,
  layers,
  onLayersChange,
  trackOn,
  onSelect,
  overlay,
  anchor = null,
  recenterKey = 0,
}: FleetMapProps) {
  const { flyRequest } = useFleet();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [mapType, setMapType] = useState<MapType>("map");
  const [zoom, setZoom] = useState(CHENNAI_ZOOM);
  const [isFullscreen, setIsFullscreen] = useState(false);
  /* Pixel position of the anchored marker, kept up to date by AnchorTracker. */
  const [anchorPoint, setAnchorPoint] = useState<AnchorPoint | null>(null);
  const hasAnchor = Boolean(anchor);
  useEffect(() => {
    if (!hasAnchor) setAnchorPoint(null);
  }, [hasAnchor]);

  useEffect(() => {
    const handler = () => setIsFullscreen(document.fullscreenElement === wrapperRef.current);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await wrapperRef.current?.requestFullscreen();
    } catch {
      /* fullscreen may be blocked by the embedding context */
    }
  }, []);

  const recenter = useCallback(() => {
    if (selected && recenterKey > 0) {
      mapRef.current?.flyTo([selected.lat, selected.lng], Math.max(mapRef.current.getZoom(), 14), { duration: 0.8 });
    } else {
      mapRef.current?.flyTo(CHENNAI_CENTER, CHENNAI_ZOOM, { duration: 0.8 });
    }
  }, [selected, recenterKey]);

  const trail = useMemo(() => (selected && layers.history ? trailPoints(selected) : []), [selected, layers.history]);
  const showLabels = layers.labels && zoom >= LABEL_MIN_ZOOM;
  const legendCounts = STATUS_ORDER.map((s) => ({ s, n: vehicles.filter((v) => v.status === s).length }));

  return (
    <div ref={wrapperRef} className="relative h-full w-full overflow-hidden bg-[#e8ecf1]">
      <MapContainer
        ref={mapRef}
        center={CHENNAI_CENTER}
        zoom={CHENNAI_ZOOM}
        zoomControl={false}
        scrollWheelZoom
        className="h-full w-full"
        attributionControl
      >
        <ZoomTracker onZoom={setZoom} />
        <MapController target={selected} flyId={flyRequest?.id ?? 0} follow={trackOn} />
        <AnchorTracker anchor={anchor} onAnchorChange={setAnchorPoint} />

        {mapType === "map" ? (
          <TileLayer
            key="osm"
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={19}
          />
        ) : (
          <>
            <TileLayer
              key="satellite"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Imagery &copy; Esri, Maxar, Earthstar Geographics"
              maxZoom={19}
            />
            <TileLayer
              key="satellite-labels"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
          </>
        )}

        {layers.geofences &&
          GEOFENCES.map((g) => (
            <Circle
              key={g.id}
              center={[g.lat, g.lng]}
              radius={g.radiusM}
              pathOptions={{ color: "#0b1f3a", weight: 1, dashArray: "4 4", fillColor: "#1f6feb", fillOpacity: 0.07 }}
            >
              <Tooltip sticky>{g.name} · radius {fmtInt(g.radiusM)} m</Tooltip>
            </Circle>
          ))}

        {layers.localities &&
          LOCALITY_ICONS.map((l) => <Marker key={l.name} position={[l.lat, l.lng]} icon={l.icon} interactive={false} keyboard={false} />)}

        {layers.markers &&
          vehicles.map((v) => (
            <VehicleMarker
              key={v.plate}
              vehicle={v}
              selected={selected?.plate === v.plate}
              showLabel={showLabels}
              onSelect={onSelect}
            />
          ))}

        {trail.length > 1 && (
          <Polyline positions={trail} pathOptions={{ color: "#1f6feb", weight: 3, dashArray: "6 6", opacity: 0.85 }} />
        )}
      </MapContainer>

      {/* Floating vehicle card, anchored to the selected marker where possible */}
      {overlay && anchorPoint && (
        <div
          /* Above Leaflet's marker (600) and popup (700) panes, below its
             control containers (800) and the app's dialogs. */
          className="pointer-events-none absolute z-[750]"
          style={{
            /*
             * The card is ~215px tall / 492px wide and is anchored by its
             * bottom-centre point, so it sits just above the selected marker.
             * Every edge is clamped so the card always stays fully inside the
             * map and clear of the right-hand control column (48px) and the
             * bottom-left legend (12px).
             */
            left: `clamp(12px, ${Math.round(anchorPoint.x - 246)}px, max(12px, calc(100% - 540px)))`,
            top: `clamp(228px, ${Math.round(anchorPoint.y - 14)}px, calc(100% - 24px))`,
            transform: "translateY(-100%)",
          }}
        >
          {overlay}
        </div>
      )}

      {/* Top-left status chip */}
      <div className="pointer-events-none absolute left-3 top-3 z-[500] flex items-center gap-2 rounded-md border border-navy-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
        <span className="rounded-sm bg-electric-500 px-1 text-[9px] font-bold tracking-wider text-white">SIMULATED</span>
        <span className="text-[11px] font-medium text-navy-800">Chennai, Tamil Nadu · GPS feed</span>
      </div>

      {/* Top-right toolbar */}
      <div className="absolute right-3 top-3 z-[500] flex items-center gap-1.5">
        <div className="flex rounded-md border border-navy-200 bg-white p-0.5 shadow-sm" role="group" aria-label="Map type">
          {(["map", "satellite"] as MapType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setMapType(t)}
              className={cn(
                "h-6 rounded-sm px-2.5 text-[11px] font-medium capitalize",
                mapType === t ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
              )}
            >
              {t === "map" ? "Map" : "Satellite"}
            </button>
          ))}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="bg-white shadow-sm">
              <Layers /> Layers
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-60">
            <DropdownMenuLabel>Map layers</DropdownMenuLabel>
            {LAYER_LABELS.map((l) => (
              <DropdownMenuCheckboxItem
                key={l.key}
                checked={layers[l.key]}
                onCheckedChange={(checked) => onLayersChange({ ...layers, [l.key]: checked === true })}
                onSelect={(e) => e.preventDefault()}
              >
                {l.label}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <p className="px-2 pb-1.5 text-[10px] leading-snug text-navy-500">
              Registration labels appear from zoom {LABEL_MIN_ZOOM}. Geofences are simulated boundaries.
            </p>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="outline" size="icon" className="bg-white shadow-sm" onClick={toggleFullscreen} aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"} title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}>
          {isFullscreen ? <Minimize2 /> : <Maximize2 />}
        </Button>
      </div>

      {/* Zoom controls */}
      <div className="absolute right-3 top-1/2 z-[500] flex -translate-y-1/2 flex-col overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
        <button type="button" onClick={() => mapRef.current?.zoomIn()} className="flex size-8 items-center justify-center text-navy-700 hover:bg-navy-50" aria-label="Zoom in" title="Zoom in">
          <Plus className="size-4" />
        </button>
        <div className="h-px bg-navy-200" />
        <button type="button" onClick={() => mapRef.current?.zoomOut()} className="flex size-8 items-center justify-center text-navy-700 hover:bg-navy-50" aria-label="Zoom out" title="Zoom out">
          <Minus className="size-4" />
        </button>
        <div className="h-px bg-navy-200" />
        <button
          type="button"
          onClick={recenter}
          className="flex size-8 items-center justify-center text-navy-700 hover:bg-navy-50"
          aria-label={selected && recenterKey > 0 ? "Recentre on selected vehicle" : "Recentre on Chennai"}
          title={selected && recenterKey > 0 ? "Recentre on selected vehicle" : "Recentre on Chennai"}
        >
          <Crosshair className="size-4" />
        </button>
      </div>

      {/* Bottom-left legend */}
      <div className="absolute bottom-3 left-3 z-[500] flex items-center gap-3 rounded-md border border-navy-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
        {legendCounts.map(({ s, n }) => (
          <span key={s} className="flex items-center gap-1.5 text-[11px] text-navy-700">
            <span className="size-2.5 rounded-full border border-white shadow-[0_0_0_1px_rgba(11,31,58,0.35)]" style={{ backgroundColor: STATUS_META[s].hex }} />
            {STATUS_META[s].label}
            <span className="font-semibold tabular-nums text-navy-900">{n}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
