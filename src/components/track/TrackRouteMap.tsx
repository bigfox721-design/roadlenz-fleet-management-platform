import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import { Map as LeafletMap } from "leaflet";
import { CHENNAI_CENTER, CHENNAI_ZOOM } from "@/data/vehicles";
import { fmtDateTime, fmtTime } from "@/lib/format";
import { haversineKm, type GpsRecord, type TrackHistory } from "@/data/trackHistory";
import { MAP_PROVIDERS, type MapProviderId } from "@/components/map/MapProviderSelector";

export type MapType = MapProviderId;

/* ---------- Div icons ---------- */

const endpointIcon = (kind: "S" | "E") =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div class="rl-endpoint rl-${kind.toLowerCase()}">${kind}</div>`,
  });

/** Small circular intermediate point (replaces the old square "P" badges). */
const pointIcon = () =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [12, 12],
    iconAnchor: [6, 6],
    html: `<div class="rl-trk-dot"></div>`,
  });

/** Dedicated GPS-derived stop marker: a yellow dot inside a soft halo. */
const stopIcon = () =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `<div class="rl-trk-stop"></div>`,
  });

const gapIcon = () =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div class="rl-gap">!</div>`,
  });

const vehicleIcon = () =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div class="rl-playhead"></div>`,
  });

const arrowIcon = (angle: number) =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    html: `<div class="rl-arrow" style="transform:rotate(${angle}deg)">&#9654;</div>`,
  });

/* ---------- Imperative map controller ---------- */

interface ControllerProps {
  mapRef: React.RefObject<LeafletMap | null>;
  bounds: [number, number][];
  fitKey: number;
  followTarget: [number, number] | null;
}

function MapController({ mapRef, bounds, fitKey, followTarget }: ControllerProps) {
  const map = useMap();
  mapRef.current = map;

  /* Fit once the route is loaded, and whenever the operator asks for it. */
  useEffect(() => {
    if (bounds.length < 2) {
      map.setView(CHENNAI_CENTER, CHENNAI_ZOOM);
      return;
    }
    const b = L.latLngBounds(bounds.map(([la, ln]) => L.latLng(la, ln)));
    map.fitBounds(b, { padding: [40, 40], maxZoom: 15 });
  }, [map, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Follow the playback marker. */
  useEffect(() => {
    if (followTarget) map.panTo(followTarget, { animate: true, duration: 0.4 });
  }, [map, followTarget?.[0], followTarget?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);

  return null;
}

/* ---------- Public component ---------- */

interface TrackMapProps {
  history: TrackHistory;
  mapType: MapType;
  fitKey: number;
  follow: boolean;
  /** Playback cursor position, or the last recorded fix when not playing. */
  cursor: GpsRecord | null;
  mapRef: React.RefObject<LeafletMap | null>;
  /** Index into history.stops of the stop the operator selected, or null. */
  selectedStop: number | null;
  onSelectStop: (index: number | null) => void;
  onSelectRoute: () => void;
  /** Layer visibility, driven by the Layers menu. */
  showStops: boolean;
  showGaps: boolean;
  showArrows: boolean;
}

/** Point on the first record of the history and last record of the history. */
export function routeEndpoints(history: TrackHistory) {
  const first = history.records[0] ?? null;
  const last = history.records[history.records.length - 1] ?? null;
  return { start: first, end: last };
}

/**
 * A journey can contain repeated fixes at the same position (a vehicle standing
 * at a stop). Those produce zero-length polyline segments, so they are collapsed
 * to a single vertex — one continuous, non-degenerate route line.
 */
function distinctPoints(records: GpsRecord[]): GpsRecord[] {
  const out: GpsRecord[] = [];
  for (const r of records) {
    const prev = out[out.length - 1];
    if (!prev || haversineKm(prev.lat, prev.lng, r.lat, r.lng) > 0.005) out.push(r);
  }
  return out;
}

/** Falls back to single-point journeys losing their final vertex. */
function routeVertices(records: GpsRecord[]): GpsRecord[] {
  const base = distinctPoints(records);
  const last = records[records.length - 1];
  if (base.length === 0) return records.slice(-1);
  if (base[base.length - 1] !== last) base.push(last);
  return base;
}

export function TrackRouteMap({
  history,
  mapType,
  fitKey,
  follow,
  cursor,
  mapRef,
  selectedStop,
  onSelectStop,
  onSelectRoute,
  showStops,
  showGaps,
  showArrows,
}: TrackMapProps) {
  const { start, end } = routeEndpoints(history);

  /* One continuous polyline through the recorded fixes, in chronological order. */
  const verts = useMemo(() => routeVertices(history.records), [history]);
  const line = useMemo(() => verts.map((r) => [r.lat, r.lng] as [number, number]), [verts]);

  /* Fit must frame the whole journey INCLUDING every stop, gap and endpoint, so
     no marker can fall outside the fitted view. */
  const bounds = useMemo(() => {
    const pts: [number, number][] = line.map((p) => [p[0], p[1]] as [number, number]);
    for (const st of history.stops) pts.push([st.lat, st.lng]);
    for (const r of history.records) if (r.gap) pts.push([r.lat, r.lng]);
    return pts;
  }, [line, history]);

  /* Intermediate recorded points: small circular blue dots, thinned so they
     never crowd the map (target ~16 markers for a 29 km journey). */
  const dots = useMemo(() => {
    const inner = verts.slice(1, -1);
    if (inner.length === 0) return [];
    const stride = Math.max(1, Math.ceil(inner.length / 16));
    const out: GpsRecord[] = [];
    for (let i = 0; i < inner.length; i += stride) {
      const d = inner[i];
      /* Never stack a plain dot on a stop marker. */
      if (history.stops.some((st) => haversineKm(st.lat, st.lng, d.lat, d.lng) < 0.03)) continue;
      out.push(d);
    }
    return out;
  }, [verts, history.stops]);

  /* Direction arrows on a sparse stride so they read as flow, not clutter. */
  const arrows = useMemo(() => {
    const out: { pos: [number, number]; angle: number }[] = [];
    const stride = Math.max(2, Math.ceil(verts.length / 7));
    for (let i = Math.floor(stride / 2); i < verts.length - 1; i += stride) {
      const a = verts[i];
      const b = verts[i + 1];
      if (!b) break;
      const dy = b.lat - a.lat;
      const dx = b.lng - a.lng;
      out.push({ pos: [a.lat, a.lng], angle: (Math.atan2(dx, dy) * 180) / Math.PI });
    }
    return out;
  }, [verts]);

  const followTarget: [number, number] | null = follow && cursor ? [cursor.lat, cursor.lng] : null;

  const iconS = useMemo(() => endpointIcon("S"), []);
  const iconE = useMemo(() => endpointIcon("E"), []);
  const iconDot = useMemo(() => pointIcon(), []);
  const iconStop = useMemo(() => stopIcon(), []);
  const iconGap = useMemo(() => gapIcon(), []);
  const iconVehicle = useMemo(() => vehicleIcon(), []);
  const provider = MAP_PROVIDERS.find((item) => item.id === mapType) ?? MAP_PROVIDERS[0];

  return (
    <MapContainer
      center={CHENNAI_CENTER}
      zoom={CHENNAI_ZOOM}
      zoomControl={false}
      scrollWheelZoom
      className="h-full w-full"
      attributionControl
    >
      <MapController mapRef={mapRef} bounds={bounds} fitKey={fitKey} followTarget={followTarget} />

      <TileLayer key={provider.id} url={provider.url} attribution={provider.attribution} maxZoom={provider.maxZoom} />

      {/* Single continuous travelled route */}
      {line.length > 1 && (
        <Polyline
          positions={line}
          pathOptions={{ color: "#1f6feb", weight: 4, opacity: 0.92, lineJoin: "round", lineCap: "round" }}
          eventHandlers={{ click: onSelectRoute }}
        />
      )}

      {/* Direction of travel */}
      {showArrows && arrows.map((a, i) => (
        <Marker key={`a-${i}`} position={a.pos} icon={arrowIcon(a.angle)} interactive={false} keyboard={false} zIndexOffset={300} />
      ))}

      {/* Intermediate recorded positions — small blue dots, no parking badges */}
      {dots.map((d, i) => (
        <Marker key={`d-${i}`} position={[d.lat, d.lng]} icon={iconDot} zIndexOffset={350} keyboard={false}>
          <Tooltip direction="top" offset={[0, -8]}>
            {fmtTime(new Date(d.t).toISOString())} · {Math.round(d.speed)} km/h
          </Tooltip>
        </Marker>
      ))}

      {/* Recorded stops — one marker per entry in history.stops, which is the
          same array the "Total Stops" metric counts. No slicing, no limit. */}
      {showStops && history.stops.map((st, i) => (
        <Marker
          key={`st-${i}`}
          position={[st.lat, st.lng]}
          icon={iconStop}
          zIndexOffset={selectedStop === i ? 700 : 500}
          eventHandlers={{ click: () => onSelectStop(i) }}
        >
          <Popup
            autoPan
            maxWidth={280}
            className="rl-track-event-popup"
            eventHandlers={{ remove: () => onSelectStop(null) }}
          >
            <div className="min-w-[220px] max-w-[250px]">
              <div className="mb-1.5 border-b border-navy-100 pb-1 text-xs font-semibold text-navy-900">{st.location}</div>
              <dl className="grid grid-cols-[76px_minmax(0,1fr)] gap-x-2 gap-y-1 text-[11px] leading-4">
                <dt className="text-navy-500">Point type</dt><dd className="font-medium text-navy-900">Stop</dd>
                <dt className="text-navy-500">Vehicle</dt><dd className="font-semibold text-navy-900">{history.plate}</dd>
                <dt className="text-navy-500">Arrival</dt><dd className="tabular-nums text-navy-800">{fmtDateTime(new Date(st.arriveMs).toISOString())}</dd>
                <dt className="text-navy-500">Departure</dt><dd className="tabular-nums text-navy-800">{fmtDateTime(new Date(st.departMs).toISOString())}</dd>
                <dt className="text-navy-500">Duration</dt><dd className="font-medium text-navy-900">{st.durationMin} min</dd>
              </dl>
            </div>
          </Popup>
        </Marker>
      ))}

      {/* GPS gaps — orange, only where a fix is genuinely missing */}
      {showGaps && history.records.map((r, i) =>
        r.gap ? (
          <Marker key={`g-${i}`} position={[r.lat, r.lng]} icon={iconGap} zIndexOffset={450}>
            <Tooltip direction="top" offset={[0, -10]}>
              GPS gap — no signal before {fmtTime(new Date(r.t).toISOString())}
            </Tooltip>
          </Marker>
        ) : null
      )}

      {/* Playback position */}
      {cursor && (
        <Marker position={[cursor.lat, cursor.lng]} icon={iconVehicle} zIndexOffset={600}>
          <Tooltip direction="top" offset={[0, -14]}>
            {fmtTime(new Date(cursor.t).toISOString())} · {Math.round(cursor.speed)} km/h
          </Tooltip>
        </Marker>
      )}

      {/* Start / end — from the first and last records, never the visual direction */}
      {start && (
        <Marker position={[start.lat, start.lng]} icon={iconS} zIndexOffset={900} keyboard eventHandlers={{ click: onSelectRoute }}>
          <Tooltip direction="top" offset={[0, -16]} permanent className="rl-trk-label">
            <span className="rl-trk-label-title">Start</span>
            <span className="rl-trk-label-sub">{history.route.from.name}</span>
          </Tooltip>
        </Marker>
      )}
      {end && (
        <Marker position={[end.lat, end.lng]} icon={iconE} zIndexOffset={900} keyboard eventHandlers={{ click: onSelectRoute }}>
          <Tooltip direction="top" offset={[0, -16]} permanent className="rl-trk-label">
            <span className="rl-trk-label-title">End</span>
            <span className="rl-trk-label-sub">{history.route.to.name}</span>
          </Tooltip>
        </Marker>
      )}
    </MapContainer>
  );
}
