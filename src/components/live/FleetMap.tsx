import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Circle, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import {
  Check,
  ChevronDown,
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
import { STATUS_META } from "@/lib/status";
import type { Vehicle } from "@/types/fleet";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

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

type MapProviderId = "osm" | "osm-hot" | "topo" | "esri-imagery";
type TileStatus = "loading" | "loaded" | "error";
const MAP_PROVIDERS: { id: MapProviderId; label: string; url: string; attribution: string; maxZoom: number }[] = [
  { id: "osm", label: "OSM", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19 },
  { id: "osm-hot", label: "OSM HOT", url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Tiles style by <a href="https://www.hotosm.org/">Humanitarian OpenStreetMap Team</a>', maxZoom: 19 },
  { id: "topo", label: "Topo", url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM · Map style: <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)', maxZoom: 17 },
  { id: "esri-imagery", label: "Esri Imagery", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community', maxZoom: 19 },
];
const GLOBAL_PROVIDERS = ["Google Road", "Google Sat", "Google Hybrid"] as const;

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
    const label = selected && showLabel ? `<span class="rl-label">${vehicle.plate}</span>` : "";
    return L.divIcon({
      className: "rl-icon",
      iconSize: [10, 10],
      iconAnchor: [5, 5],
      html: `<div class="rl-marker${selected ? " is-selected" : ""}" style="--c:${STATUS_META[vehicle.status].hex}"><span class="rl-dot"></span>${label}</div>`,
    });
  }, [vehicle.plate, vehicle.status, selected, showLabel]);

  return (
    <Marker
      position={[vehicle.lat, vehicle.lng]}
      icon={icon}
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{ click: () => onSelect(vehicle.plate) }}
    ><Tooltip direction="top" offset={[0,-6]}>{vehicle.plate}</Tooltip></Marker>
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
  const [provider, setProvider] = useState<MapProviderId>("osm");
  const [tileStatus, setTileStatus] = useState<TileStatus>("loading");
  const [tileRetry, setTileRetry] = useState(0);
  const providerRef = useRef(provider);
  providerRef.current = provider;
  const selectedProvider = MAP_PROVIDERS.find((item) => item.id === provider)!;
  const [isFullscreen, setIsFullscreen] = useState(false);
  /* Pixel position of the anchored marker, kept up to date by AnchorTracker. */
  const [anchorPoint, setAnchorPoint] = useState<AnchorPoint | null>(null);
  const hasAnchor = Boolean(anchor);
  useEffect(() => { setTileStatus("loading"); }, [provider, tileRetry]);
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
        <MapController target={selected} flyId={flyRequest?.id ?? 0} follow={trackOn} />
        <AnchorTracker anchor={anchor} onAnchorChange={setAnchorPoint} />

        <TileLayer
          key={`${provider}-${tileRetry}`}
          url={selectedProvider.url}
          attribution={selectedProvider.attribution}
          maxZoom={selectedProvider.maxZoom}
          eventHandlers={{
            loading: () => { if (providerRef.current === provider) setTileStatus("loading"); },
            load: () => { if (providerRef.current === provider) setTileStatus((current) => current === "error" ? current : "loaded"); },
            tileerror: () => { if (providerRef.current === provider) setTileStatus("error"); },
          }}
        />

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
              showLabel={layers.labels}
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
             * Compact popup is anchored above the selected marker and clamped
             * within the map bounds without covering the right-side controls.
             */
            left: `clamp(12px, ${Math.round(anchorPoint.x - 175)}px, max(12px, calc(100% - 380px)))`,
            top: `clamp(190px, ${Math.round(anchorPoint.y - 12)}px, calc(100% - 18px))`,
            transform: "translateY(-100%)",
          }}
        >
          {overlay}
        </div>
      )}

      {/* Map provider, layer and fullscreen controls */}
      <div className="absolute right-3 top-3 z-[500] flex items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-2 bg-white shadow-sm" aria-label={`Map Provider: ${selectedProvider.label}`}>
              <span className="text-xs text-navy-500">Map Provider</span>
              <span className="text-xs font-semibold text-navy-900">{selectedProvider.label}</span>
              <ChevronDown className="size-3.5 text-navy-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-navy-500">Free Maps</DropdownMenuLabel>
            {MAP_PROVIDERS.map((item) => (
              <DropdownMenuItem key={item.id} onSelect={() => { setProvider(item.id); setTileStatus("loading"); }} className="flex cursor-pointer items-center justify-between gap-3 text-xs">
                <span>{item.label}</span>{provider===item.id&&<Check className="size-3.5 text-teal-700"/>}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-navy-500">Global Providers</DropdownMenuLabel>
            {GLOBAL_PROVIDERS.map((label) => (
              <DropdownMenuItem key={label} disabled className="flex items-center justify-between gap-2 text-xs opacity-60">
                <span>{label}</span><span className="text-[10px] text-slate-500">API key required</span>
              </DropdownMenuItem>
            ))}
            <p className="px-2 pb-1.5 pt-1 text-[10px] leading-4 text-slate-500">Google Maps JavaScript API key and billing are not configured. Google layers are unavailable in this demo.</p>
          </DropdownMenuContent>
        </DropdownMenu>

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
            <p className="px-2 pb-1.5 text-xs leading-snug text-navy-500">
              Hover markers to view registrations. Geofences are simulated boundaries.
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

      {tileStatus!=="loaded"&&<div role="status" className={`absolute bottom-3 left-3 z-[500] flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs shadow-sm ${tileStatus==="error"?"border-rose-200 bg-white text-rose-800":"border-slate-200 bg-white/95 text-slate-600"}`}>
        <span>{tileStatus==="error"?`${selectedProvider.label} tiles failed to load.`:`Loading ${selectedProvider.label} map tiles…`}</span>
        {tileStatus==="error"&&<button type="button" className="font-semibold text-blue-700 hover:underline" onClick={()=>setTileRetry(n=>n+1)}>Retry</button>}
      </div>}
    </div>
  );
}
