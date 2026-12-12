import { memo, useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { ChevronDown, Layers, Locate, Minus, Plus } from "lucide-react";
import { CHENNAI_CENTER, CHENNAI_ZOOM } from "@/data/vehicles";
import { STATUS_META } from "@/lib/status";
import { CAPABILITY_META, videoProfile } from "@/data/videoCameras";
import type { Vehicle } from "@/types/fleet";
import { cn } from "@/utils/cn";

/*
 * RIGHT-HAND MAP
 *
 * Reuses the shared fleet dataset and the same coordinates as the Live Fleet
 * module (no second vehicle database). Nearby vehicles are grouped by grid
 * clustering at the current zoom, so 126 markers become a readable set of
 * clusters rather than an unreadable pile.
 */

interface Props {
  vehicles: Vehicle[];
  selectedPlate: string | null;
  onSelect: (plate: string) => void;
  /** Fill the parent box instead of claiming its own 35% width. */
  fill?: boolean;
}

/** Basemap choices offered by the layers control. */
const BASEMAPS = {
  street: {
    label: "Street",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagery &copy; Esri",
    maxZoom: 18,
  },
} as const;

type BasemapKey = keyof typeof BASEMAPS;

/**
 * Tile providers. Only ones that work from the browser without an API key are
 * enabled; the others are listed so the operator can see what the platform
 * supports once keys are configured, and are visibly disabled.
 */
const PROVIDERS = {
  openstreetmap: { label: "OpenStreetMap", note: "Free tiles · active", enabled: true },
  google: { label: "Google Maps", note: "Needs API key", enabled: false },
  mapbox: { label: "Mapbox", note: "Needs access token", enabled: false },
} as const;

type ProviderKey = keyof typeof PROVIDERS;

/** Grid cell size in degrees at a given zoom. Smaller cells as you zoom in. */
function cellSize(zoom: number): number {
  return 0.6 / Math.pow(2, Math.max(0, zoom - 8));
}

interface Cluster {
  key: string;
  lat: number;
  lng: number;
  vehicles: Vehicle[];
}

/** Group vehicles into grid cells; a cell with one vehicle is a plain marker. */
function clusterVehicles(vehicles: Vehicle[], zoom: number): Cluster[] {
  const size = cellSize(zoom);
  const buckets = new Map<string, Vehicle[]>();
  for (const v of vehicles) {
    const k = `${Math.floor(v.lat / size)}:${Math.floor(v.lng / size)}`;
    const list = buckets.get(k);
    if (list) list.push(v);
    else buckets.set(k, [v]);
  }
  return [...buckets.entries()].map(([key, list]) => ({
    key,
    lat: list.reduce((s, v) => s + v.lat, 0) / list.length,
    lng: list.reduce((s, v) => s + v.lng, 0) / list.length,
    vehicles: list,
  }));
}

const clusterIcon = (count: number, alarmCount: number, selected: boolean) =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div class="rl-vcluster${selected ? " is-selected" : ""}" style="--c:${
      alarmCount > 0 ? "#dc2626" : "#1f6feb"
    }"><span>${count}</span></div>`,
  });

const vehicleIcon = (v: Vehicle, selected: boolean) =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `<div class="rl-marker${selected ? " is-selected" : ""}" style="--c:${STATUS_META[v.status].hex}"><span class="rl-dot"></span></div>`,
  });

function ZoomWatcher({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMap();
  useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()) });
  useEffect(() => {
    onZoom(map.getZoom());
  }, [map, onZoom]);
  return null;
}

function ResizeKeeper() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

/** Flies to the selected vehicle when the selection changes from outside the map. */
function SelectionFollower({ target, token }: { target: Vehicle | null; token: number }) {
  const map = useMap();
  useEffect(() => {
    if (!target || token === 0) return;
    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [token, map, target]);
  return null;
}

const VehicleMarkers = memo(function VehicleMarkers({
  vehicles,
  selectedPlate,
  onSelect,
  zoom,
  onZoomChange,
}: {
  vehicles: Vehicle[];
  selectedPlate: string | null;
  onSelect: (p: string) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
}) {
  const clusters = useMemo(() => clusterVehicles(vehicles, zoom), [vehicles, zoom]);

  return (
    <>
      <ZoomWatcher onZoom={onZoomChange} />
      {clusters.map((c) => {
        if (c.vehicles.length === 1) {
          const v = c.vehicles[0];
          return (
            <Marker
              key={v.plate}
              position={[v.lat, v.lng]}
              icon={vehicleIcon(v, v.plate === selectedPlate)}
              zIndexOffset={v.plate === selectedPlate ? 1000 : 0}
              eventHandlers={{ click: () => onSelect(v.plate) }}
            />
          );
        }
        const alarms = c.vehicles.filter((v) => v.status === "alarm").length;
        const containsSelected = c.vehicles.some((v) => v.plate === selectedPlate);
        return (
          <Marker
            key={c.key}
            position={[c.lat, c.lng]}
            icon={clusterIcon(c.vehicles.length, alarms, containsSelected)}
            eventHandlers={{
              click: () => {
                /* Zooming in splits the cluster rather than picking arbitrarily. */
                onZoomChange(zoom + 2);
              },
            }}
          />
        );
      })}
    </>
  );
});

export function VideoMap({ vehicles, selectedPlate, onSelect, fill }: Props) {
  const [zoom, setZoom] = useState(CHENNAI_ZOOM);
  const [maximised] = useState(false);
  const [basemap, setBasemap] = useState<BasemapKey>("street");
  const [layersOpen, setLayersOpen] = useState(false);
  const [provider, setProvider] = useState<ProviderKey>("openstreetmap");
  const [providerOpen, setProviderOpen] = useState(false);
  const [followToken, setFollowToken] = useState(0);
  const mapRef = { current: null as L.Map | null };

  const selected = vehicles.find((v) => v.plate === selectedPlate) ?? null;

  /* Re-centre when the selection changes (map click or sidebar click). */
  useEffect(() => {
    if (selected) setFollowToken((t) => t + 1);
  }, [selectedPlate]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className={cn(
        "flex flex-col border-navy-200 bg-white",
        maximised
          ? "absolute inset-0 z-[900] border-l"
          : fill
            ? "h-full w-full border-l"
            : "h-full w-[35%] min-w-[260px] shrink-0 border-l"
      )}
    >
      <div className="relative min-h-0 flex-1">
        <MapContainer
          center={CHENNAI_CENTER}
          zoom={CHENNAI_ZOOM}
          zoomControl={false}
          className="h-full w-full"
          ref={(m) => {
            mapRef.current = m ?? null;
          }}
        >
          <TileLayer
            key={basemap}
            url={BASEMAPS[basemap].url}
            attribution={BASEMAPS[basemap].attribution}
            maxZoom={BASEMAPS[basemap].maxZoom}
          />
          <ResizeKeeper />
          <SelectionFollower target={selected} token={followToken} />
          <VehicleMarkers
            vehicles={vehicles}
            selectedPlate={selectedPlate}
            onSelect={onSelect}
            zoom={zoom}
            onZoomChange={setZoom}
          />
        </MapContainer>

        {/* Map / Satellite switch, top-left, as in the reference */}
        <div className="absolute left-2 top-2 z-[500] overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
          <div className="flex">
            {(Object.keys(BASEMAPS) as BasemapKey[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setBasemap(k)}
                aria-pressed={basemap === k}
                title={`Show the ${BASEMAPS[k].label.toLowerCase()} basemap`}
                className={cn(
                  "h-8 px-3 text-[12px] font-semibold transition-colors",
                  basemap === k ? "bg-electric-500 text-white" : "bg-white text-navy-700 hover:bg-navy-50"
                )}
              >
                {BASEMAPS[k].label}
              </button>
            ))}
          </div>
        </div>

        {/* Provider selector, top-right, mirroring the reference's "Google Maps" chip */}
        <div className="absolute right-2 top-2 z-[500]">
          <button
            type="button"
            onClick={() => setProviderOpen((o) => !o)}
            aria-label="Map provider"
            aria-expanded={providerOpen}
            title="Choose the map provider"
            className="flex h-8 items-center gap-1.5 rounded-md border border-navy-200 bg-white px-2.5 text-[12px] font-medium text-navy-800 shadow-sm hover:bg-navy-50"
          >
            {PROVIDERS[provider].label}
            <ChevronDown className="size-3.5 text-navy-500" />
          </button>
          {providerOpen && (
            <div className="mt-1 w-[152px] overflow-hidden rounded-md border border-navy-200 bg-white py-0.5 shadow-md">
              {(Object.keys(PROVIDERS) as ProviderKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setProvider(k);
                    setProviderOpen(false);
                  }}
                  aria-pressed={provider === k}
                  className={cn(
                    "flex w-full items-start gap-1.5 px-2 py-1.5 text-left",
                    provider === k ? "bg-electric-50" : "hover:bg-navy-50"
                  )}
                >
                  <span className="mt-0.5 flex size-3 items-center justify-center">
                    {provider === k && <span className="size-1.5 rounded-full bg-electric-500" />}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-[11px] font-medium", provider === k ? "text-electric-700" : "text-navy-800")}>
                      {PROVIDERS[k].label}
                    </span>
                    <span className="block text-[9px] leading-3 text-navy-500">{PROVIDERS[k].note}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Zoom controls */}
        <div className="absolute right-2 top-12 z-[500] flex flex-col overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            className="flex size-7 items-center justify-center text-navy-700 hover:bg-navy-50 [&_svg]:size-4"
            onClick={() => mapRef.current?.zoomIn()}
          >
            <Plus />
          </button>
          <span className="h-px bg-navy-200" />
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            className="flex size-7 items-center justify-center text-navy-700 hover:bg-navy-50 [&_svg]:size-4"
            onClick={() => mapRef.current?.zoomOut()}
          >
            <Minus />
          </button>
        </div>

        {/* Layers / basemap control */}
        <div className="absolute right-2 top-[112px] z-[500]">
          <button
            type="button"
            onClick={() => setLayersOpen((o) => !o)}
            aria-label="Map layers"
            aria-expanded={layersOpen}
            title="Map layers"
            className="flex size-6 items-center justify-center rounded-md border border-navy-200 bg-white text-navy-700 shadow-sm hover:bg-navy-50 [&_svg]:size-3.5"
          >
            <Layers />
          </button>
          {layersOpen && (
            <div className="mt-1 w-[104px] overflow-hidden rounded-md border border-navy-200 bg-white py-0.5 shadow-sm">
              <p className="px-1.5 pb-0.5 text-[8.5px] font-semibold uppercase tracking-wide text-navy-400">Basemap</p>
              {(Object.keys(BASEMAPS) as BasemapKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setBasemap(k);
                    setLayersOpen(false);
                  }}
                  aria-pressed={basemap === k}
                  className={cn(
                    "flex w-full items-center gap-1 px-1.5 py-1 text-left text-[10px]",
                    basemap === k ? "bg-electric-50 font-semibold text-electric-700" : "text-navy-700 hover:bg-navy-50"
                  )}
                >
                  <span className={cn("size-2 rounded-full border", basemap === k ? "border-electric-500 bg-electric-500" : "border-navy-300")} />
                  {BASEMAPS[k].label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Locate / centre control */}
        <div className="absolute right-2 top-[146px] z-[500]">
          <button
            type="button"
            onClick={() => {
              if (selected) mapRef.current?.flyTo([selected.lat, selected.lng], Math.max(mapRef.current.getZoom(), 14));
              else mapRef.current?.setView(CHENNAI_CENTER, CHENNAI_ZOOM);
            }}
            aria-label="Centre map on the selected vehicle"
            title={selected ? "Centre on the selected vehicle" : "Centre on the fleet operating area"}
            className="flex size-7 items-center justify-center rounded-md border border-navy-200 bg-white text-navy-700 shadow-sm hover:bg-navy-50 [&_svg]:size-4"
          >
            <Locate />
          </button>
        </div>

        {/* Vehicle popup card — plate, status, type, location, speed */}
        {selected && (
          <div className="absolute left-3 top-14 z-[600] w-[206px] overflow-hidden rounded-lg border border-navy-200 bg-white shadow-lg">
            <div className="flex items-center gap-1.5 px-2.5 pt-2">
              <span className="text-[13px] font-bold text-navy-900">{selected.plate}</span>
              <button
                type="button"
                onClick={() => onSelect("")}
                aria-label="Close vehicle popup"
                title="Close popup"
                className="ml-auto flex size-4 items-center justify-center rounded-sm text-navy-400 hover:bg-navy-100 hover:text-navy-700"
              >
                <span className="text-[13px] leading-none">×</span>
              </button>
            </div>
            <div className="flex items-center gap-1 px-2.5">
              <span className={cn("size-1.5 rounded-full", STATUS_META[selected.status].dot)} />
              <span className={cn("text-[11px] font-medium", STATUS_META[selected.status].text)}>
                {STATUS_META[selected.status].label}
              </span>
            </div>
            <div className="px-2.5 pb-1 pt-1.5">
              <p className="truncate text-[10.5px] text-navy-600">
                {selected.location} · {selected.type}
              </p>
              <p className="text-[10.5px] text-navy-600">Speed: {Math.round(selected.speed)} km/h</p>
            </div>
            <div className="flex items-center justify-between border-t border-navy-100 bg-navy-50 px-2.5 py-1">
              <span className="text-[9px] text-navy-500">{selected.gpsTime.slice(11, 16)} GPS</span>
              <span className={cn("text-[9px] font-semibold", CAPABILITY_META[videoProfile(selected).capability].text)}>
                {CAPABILITY_META[videoProfile(selected).capability].label}
              </span>
            </div>
          </div>
        )}

        {/* Status legend, bottom-right, as in the reference */}
        <div className="absolute bottom-2 right-2 z-[500] flex items-center gap-2.5 rounded-md border border-navy-200 bg-white/95 px-2 py-1 shadow-sm">
          {(["online", "driving", "parked", "offline"] as const).map((k) => (
            <span key={k} className="flex items-center gap-1 text-[10px] text-navy-700">
              <span className={cn("size-1.5 rounded-full", STATUS_META[k].dot)} />
              {STATUS_META[k].label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
