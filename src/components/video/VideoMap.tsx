import { memo, useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Crosshair, Maximize2, Minimize2, Minus, Plus } from "lucide-react";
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
}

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

export function VideoMap({ vehicles, selectedPlate, onSelect }: Props) {
  const [zoom, setZoom] = useState(CHENNAI_ZOOM);
  const [maximised, setMaximised] = useState(false);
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
        maximised ? "absolute inset-0 z-[900] border-l" : "h-full w-[35%] min-w-[260px] shrink-0 border-l"
      )}
    >
      <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-navy-200 px-2">
        <Crosshair className="size-3.5 text-electric-500" />
        <h2 className="text-[11px] font-semibold text-navy-800">Live Fleet Location</h2>
        <span className="rounded-sm bg-navy-100 px-1.5 text-[10px] font-semibold tabular-nums text-navy-600">
          {vehicles.length}
        </span>
        <button
          type="button"
          onClick={() => setMaximised((m) => !m)}
          aria-label={maximised ? "Restore map" : "Fullscreen map"}
          title={maximised ? "Restore map" : "Fullscreen map"}
          className="ml-auto flex size-5 items-center justify-center rounded-sm border border-navy-200 text-navy-600 hover:bg-navy-50 [&_svg]:size-3"
        >
          {maximised ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>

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
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            maxZoom={19}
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

        {/* Zoom controls */}
        <div className="absolute right-2 top-2 z-[500] flex flex-col overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
          <button
            type="button"
            aria-label="Zoom in"
            className="flex size-6 items-center justify-center text-navy-700 hover:bg-navy-50 [&_svg]:size-3.5"
            onClick={() => mapRef.current?.zoomIn()}
          >
            <Plus />
          </button>
          <span className="h-px bg-navy-200" />
          <button
            type="button"
            aria-label="Zoom out"
            className="flex size-6 items-center justify-center text-navy-700 hover:bg-navy-50 [&_svg]:size-3.5"
            onClick={() => mapRef.current?.zoomOut()}
          >
            <Minus />
          </button>
        </div>

        {/* Selected vehicle card */}
        {selected && (
          <div className="absolute bottom-2 left-2 right-2 z-[500] rounded-md border border-navy-200 bg-white/95 px-2 py-1.5 shadow-sm">
            <div className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", STATUS_META[selected.status].dot)} />
              <span className="text-[11px] font-semibold text-navy-900">{selected.plate}</span>
              <span className={cn("text-[10px] font-medium", STATUS_META[selected.status].text)}>
                {STATUS_META[selected.status].label}
              </span>
              <span className={cn("ml-auto text-[9.5px] font-medium", CAPABILITY_META[videoProfile(selected).capability].text)}>
                {CAPABILITY_META[videoProfile(selected).capability].label}
              </span>
            </div>
            <div className="truncate text-[9.5px] text-navy-500">
              {selected.location} · {selected.type}
              {selected.speed > 0 && ` · ${Math.round(selected.speed)} km/h`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
