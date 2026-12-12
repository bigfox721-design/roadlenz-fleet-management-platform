import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import { Crosshair, Layers, Minus, Plus, X } from "lucide-react";
import { cn } from "@/utils/cn";
import { CHENNAI_CENTER, CHENNAI_ZOOM } from "@/data/vehicles";
import { fmtClockOfDay, fmtShortDate } from "@/data/playback";
import { buildTrackHistory, type GpsRecord } from "@/data/trackHistory";
import { STATUS_META } from "@/lib/status";
import type { Vehicle } from "@/types/fleet";

/*
 * RECORDING MAP
 *
 * Shows the route the vehicle actually drove inside the recording window, with
 * a playhead marker that follows the transport, start/end markers and direction
 * arrows. The GPS trail is the same simulated trail the Track module uses, so the
 * map cannot contradict it; the recording index is the simulated part here, not
 * the coordinates.
 *
 * The basemap toggle, zoom, layer menu and locate control mirror the Video
 * Monitor map so the two consoles feel like one product.
 */

const BASEMAPS = {
  street: {
    label: "Map",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagery &copy; Esri",
  },
} as const;

type BasemapKey = keyof typeof BASEMAPS;

const startIcon = () =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div class="rl-endpoint rl-s">S</div>`,
  });

const endIcon = () =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div class="rl-endpoint rl-e">E</div>`,
  });

const playheadIcon = (heading: number) =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div class="rl-playhead" style="transform:rotate(${heading}deg)"></div>`,
  });

const arrowIcon = (angle: number) =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    html: `<div class="rl-arrow" style="transform:rotate(${angle}deg)">&#9654;</div>`,
  });

/* ------------------------------------------------------------------ */

function MapBridge({
  bounds,
  fitKey,
  follow,
  target,
}: {
  bounds: [number, number][];
  fitKey: number;
  follow: boolean;
  target: [number, number] | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (bounds.length < 2) {
      map.setView(bounds[0] ?? CHENNAI_CENTER, 13);
      return;
    }
    map.fitBounds(L.latLngBounds(bounds.map(([a, b]) => L.latLng(a, b))), {
      padding: [36, 36],
      maxZoom: 15,
      animate: false,
    });
  }, [map, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (follow && target) map.panTo(target, { animate: true, duration: 0.3 });
  }, [map, follow, target?.[0], target?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Keep Leaflet honest when the splitter resizes the panel. */
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);

  return null;
}

/* ------------------------------------------------------------------ */

interface Props {
  vehicle: Vehicle;
  /** Recording session window, from the loaded index. */
  session: { startMs: number; endMs: number } | null;
  /** Playhead position; the marker sits at the nearest fix at or before it. */
  cursorMs: number;
  /** Where the map should follow when "follow" is on. */
  follow: boolean;
  /** True when a recording index is loaded; decides between route and hint. */
  hasIndex: boolean;
}

export function RecordingMap({ vehicle, session, cursorMs, follow, hasIndex }: Props) {
  const [basemap, setBasemap] = useState<BasemapKey>("street");
  const [fitKey, setFitKey] = useState(0);
  const [showLayers, setShowLayers] = useState(false);
  const [showRoute, setShowRoute] = useState(true);
  const [showArrows, setShowArrows] = useState(true);
  const [popup, setPopup] = useState(true);
  const mapRef = useRef<L.Map | null>(null);

  /* Route for the recorded window. Falls back to the vehicle's current trail so
     the map still has context before a search has been run. */
  const history = useMemo(() => {
    if (session) {
      return buildTrackHistory(vehicle, { windowStartMs: session.startMs, windowEndMs: session.endMs });
    }
    return buildTrackHistory(vehicle);
  }, [vehicle, session]);

  const points = useMemo(() => {
    const out: GpsRecord[] = [];
    for (const r of history.records) {
      const prev = out[out.length - 1];
      if (!prev || prev.lat !== r.lat || prev.lng !== r.lng) out.push(r);
    }
    return out;
  }, [history]);

  const line = useMemo(() => points.map((p) => [p.lat, p.lng] as [number, number]), [points]);

  const bounds = line.length ? line : [[vehicle.lat, vehicle.lng] as [number, number]];

  /** Nearest fix at or before the playhead. */
  const current = useMemo(() => {
    if (!points.length) return null;
    if (!session) return points[points.length - 1];
    let best = points[0];
    for (const p of points) {
      if (p.t <= cursorMs) best = p;
      else break;
    }
    return best;
  }, [points, cursorMs, session]);

  const start = points[0] ?? null;
  const end = points[points.length - 1] ?? null;

  /** Direction of travel at the playhead, for the marker's rotation. */
  const heading = useMemo(() => {
    if (!current) return vehicle.heading;
    const idx = points.indexOf(current);
    const next = points[Math.min(points.length - 1, idx + 1)];
    if (!next || next === current) return vehicle.heading;
    const deg = (Math.atan2(next.lng - current.lng, next.lat - current.lat) * 180) / Math.PI;
    return deg;
  }, [current, points, vehicle.heading]);

  const arrows = useMemo(() => {
    const out: { pos: [number, number]; angle: number }[] = [];
    if (points.length < 3) return out;
    const stride = Math.max(2, Math.ceil(points.length / 7));
    for (let i = Math.floor(stride / 2); i < points.length - 1; i += stride) {
      const a = points[i];
      const b = points[i + 1];
      const angle = (Math.atan2(b.lng - a.lng, b.lat - a.lat) * 180) / Math.PI;
      out.push({ pos: [a.lat, a.lng], angle });
    }
    return out;
  }, [points]);

  const status = STATUS_META[vehicle.status];

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden bg-navy-100">
      <MapContainer
        center={CHENNAI_CENTER}
        zoom={CHENNAI_ZOOM}
        zoomControl={false}
        className="size-full"
        ref={(m) => {
          if (m) mapRef.current = m;
        }}
      >
        <TileLayer url={BASEMAPS[basemap].url} attribution={BASEMAPS[basemap].attribution} />
        <MapBridge bounds={bounds} fitKey={fitKey} follow={follow} target={current ? [current.lat, current.lng] : null} />

        {showRoute && line.length > 1 && (
          <>
            <Polyline positions={line} pathOptions={{ color: "#1f6feb", weight: 5, opacity: 0.35 }} />
            <Polyline positions={line} pathOptions={{ color: "#1f6feb", weight: 2.5, opacity: 0.95 }} />
          </>
        )}

        {showArrows &&
          arrows.map((a, i) => (
            <Marker key={`arrow-${i}`} position={a.pos} icon={arrowIcon(a.angle)} interactive={false} />
          ))}

        {start && (
          <Marker position={[start.lat, start.lng]} icon={startIcon()}>
            <Tooltip direction="top" offset={[0, -12]}>
              Start · {fmtClockOfDay(start.t)}
            </Tooltip>
          </Marker>
        )}
        {end && (
          <Marker position={[end.lat, end.lng]} icon={endIcon()}>
            <Tooltip direction="top" offset={[0, -12]}>
              End · {fmtClockOfDay(end.t)}
            </Tooltip>
          </Marker>
        )}

        {current && <Marker position={[current.lat, current.lng]} icon={playheadIcon(heading)} zIndexOffset={500} />}
      </MapContainer>

      {/* ---- Basemap toggle ---- */}
      <div className="absolute left-2 top-2 z-[500] flex overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
        {(Object.keys(BASEMAPS) as BasemapKey[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setBasemap(k)}
            aria-pressed={basemap === k}
            aria-label={BASEMAPS[k].label}
            className={cn(
              "h-6 px-2 text-[10.5px] font-semibold transition-colors",
              basemap === k ? "bg-electric-500 text-white" : "text-navy-700 hover:bg-navy-50"
            )}
          >
            {BASEMAPS[k].label}
          </button>
        ))}
      </div>

      {/* ---- Zoom / layers / locate ---- */}
      <div className="absolute right-2 top-2 z-[500] flex flex-col gap-1">
        <MapButton label="Zoom in" onClick={() => mapRef.current?.zoomIn()}>
          <Plus />
        </MapButton>
        <MapButton label="Zoom out" onClick={() => mapRef.current?.zoomOut()}>
          <Minus />
        </MapButton>
        <MapButton
          label="Map layers"
          active={showLayers}
          onClick={() => setShowLayers((v) => !v)}
          aria-expanded={showLayers}
        >
          <Layers />
        </MapButton>
        <MapButton
          label="Centre the map on the recorded route"
          onClick={() => {
            setFitKey((k) => k + 1);
            if (current) mapRef.current?.panTo([current.lat, current.lng]);
          }}
        >
          <Crosshair />
        </MapButton>
      </div>

      {showLayers && (
        <div className="absolute right-11 top-2 z-[600] w-[132px] rounded-md border border-navy-200 bg-white p-1 shadow-lg">
          {[
            { label: "Route path", value: showRoute, set: setShowRoute },
            { label: "Direction arrows", value: showArrows, set: setShowArrows },
          ].map((l) => (
            <label
              key={l.label}
              className="flex cursor-pointer items-center gap-1.5 rounded-sm px-1.5 py-1 text-[10.5px] text-navy-700 hover:bg-navy-50"
            >
              <input
                type="checkbox"
                checked={l.value}
                onChange={(e) => l.set(e.target.checked)}
                className="size-3 accent-electric-500"
              />
              {l.label}
            </label>
          ))}
        </div>
      )}

      {/* ---- Vehicle popup ---- */}
      {popup && current && (
        <div className="absolute left-2 top-11 z-[500] w-[196px] rounded-md border border-navy-200 bg-white shadow-md">
          <div className="flex items-center gap-1.5 border-b border-navy-100 px-2 py-1">
            <span className={cn("size-1.5 shrink-0 rounded-full", status.dot)} />
            <span className="text-[11px] font-bold text-navy-900">{vehicle.plate}</span>
            <span className="truncate text-[9.5px] text-navy-500">{vehicle.company}</span>
            <button
              type="button"
              onClick={() => setPopup(false)}
              aria-label="Close vehicle popup"
              className="ml-auto flex size-4 shrink-0 items-center justify-center rounded-sm text-navy-400 hover:bg-navy-100 [&_svg]:size-3"
            >
              <X />
            </button>
          </div>
          <dl className="space-y-0.5 px-2 py-1 text-[9.5px] leading-3.5">
            <Row k="Type" v={vehicle.type} />
            <Row k="Location" v={vehicle.location} />
            <Row k="Fix time" v={`${fmtShortDate(current.t)} ${fmtClockOfDay(current.t)}`} />
            <Row k="Speed" v={`${Math.round(current.speed)} km/h`} />
            <Row k="Status" v={status.label} />
          </dl>
          {!hasIndex && (
            <p className="border-t border-navy-100 px-2 py-1 text-[9px] leading-3 text-navy-500">
              Showing the vehicle's latest trail. Run a search to frame the recorded route.
            </p>
          )}
        </div>
      )}

      {!popup && (
        <button
          type="button"
          onClick={() => setPopup(true)}
          className="absolute left-2 top-11 z-[500] rounded-md border border-navy-200 bg-white px-1.5 py-1 text-[9.5px] font-semibold text-navy-700 shadow-sm hover:bg-navy-50"
        >
          Show vehicle details
        </button>
      )}

      {/* Route summary */}
      {session && points.length > 1 && (
        <div className="absolute bottom-2 left-2 z-[500] rounded-md border border-navy-200 bg-white/95 px-2 py-1 text-[9.5px] tabular-nums text-navy-600 shadow-sm">
          <span className="font-semibold text-navy-800">{history.distanceKm.toFixed(1)} km</span> recorded route ·{" "}
          {points.length} fixes
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-1">
      <dt className="w-[46px] shrink-0 text-navy-500">{k}</dt>
      <dd className="min-w-0 flex-1 truncate font-medium text-navy-800" title={v}>
        {v}
      </dd>
    </div>
  );
}

function MapButton({
  children,
  label,
  onClick,
  active,
  ...rest
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
} & React.AriaAttributes) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      {...rest}
      className={cn(
        "flex size-7 items-center justify-center rounded-md border border-navy-200 bg-white text-navy-700 shadow-sm transition-colors hover:bg-navy-50 [&_svg]:size-3.5",
        active && "border-electric-300 bg-electric-50 text-electric-700"
      )}
    >
      {children}
    </button>
  );
}
