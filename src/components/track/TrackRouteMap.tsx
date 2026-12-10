import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import { Map as LeafletMap } from "leaflet";
import { CHENNAI_CENTER, CHENNAI_ZOOM } from "@/data/vehicles";
import { fmtTime } from "@/lib/format";
import type { GpsRecord, TrackHistory } from "@/data/trackHistory";

export type MapType = "map" | "satellite";

/* ---------- Div icons ---------- */

const endpointIcon = (kind: "S" | "E") =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div class="rl-endpoint rl-${kind.toLowerCase()}">${kind}</div>`,
  });

const parkingIcon = () =>
  L.divIcon({
    className: "rl-icon",
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `<div class="rl-stop">P</div>`,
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
  mapRef: React.MutableRefObject<LeafletMap | null>;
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
    map.fitBounds(b, { padding: [28, 28], maxZoom: 15 });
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
  mapRef: React.MutableRefObject<LeafletMap | null>;
}

/** Point on the first record of the history and last record of the history. */
export function routeEndpoints(history: TrackHistory) {
  const first = history.records[0] ?? null;
  const last = history.records[history.records.length - 1] ?? null;
  return { start: first, end: last };
}

export function TrackRouteMap({ history, mapType, fitKey, follow, cursor, mapRef }: TrackMapProps) {
  const { start, end } = routeEndpoints(history);

  const line = useMemo(() => history.records.map((r) => [r.lat, r.lng] as [number, number]), [history]);
  const bounds = line;

  /* Direction arrows every few fixes so the travel direction reads clearly. */
  const arrows = useMemo(() => {
    const out: { pos: [number, number]; angle: number }[] = [];
    for (let i = 2; i < history.records.length - 1; i += 6) {
      const a = history.records[i];
      const b = history.records[i + 1];
      if (!b) break;
      const dy = b.lat - a.lat;
      const dx = b.lng - a.lng;
      const angle = (Math.atan2(dx, dy) * 180) / Math.PI;
      out.push({ pos: [a.lat, a.lng], angle });
    }
    return out;
  }, [history]);

  const followTarget: [number, number] | null = follow && cursor ? [cursor.lat, cursor.lng] : null;

  const iconS = useMemo(() => endpointIcon("S"), []);
  const iconE = useMemo(() => endpointIcon("E"), []);
  const iconP = useMemo(() => parkingIcon(), []);
  const iconGap = useMemo(() => gapIcon(), []);
  const iconVehicle = useMemo(() => vehicleIcon(), []);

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

      {/* Travelled route */}
      {line.length > 1 && (
        <Polyline positions={line} pathOptions={{ color: "#1f6feb", weight: 4, opacity: 0.9, lineJoin: "round" }} />
      )}

      {/* Direction arrows */}
      {arrows.map((a, i) => (
        <Marker key={`a-${i}`} position={a.pos} icon={arrowIcon(a.angle)} interactive={false} keyboard={false} zIndexOffset={300} />
      ))}

      {/* Stoppages */}
      {history.stops.map((s, i) => (
        <Marker key={`p-${i}`} position={[s.lat, s.lng]} icon={iconP} zIndexOffset={400}>
          <Tooltip direction="top" offset={[0, -10]}>
            {s.location} · stopped {s.durationMin} min
          </Tooltip>
        </Marker>
      ))}

      {/* GPS gaps */}
      {history.records.map((r, i) =>
        r.gap ? (
          <Marker key={`g-${i}`} position={[r.lat, r.lng]} icon={iconGap} zIndexOffset={450}>
            <Tooltip direction="top" offset={[0, -9]}>
              GPS gap — no data before {fmtTime(new Date(r.t).toISOString())}
            </Tooltip>
          </Marker>
        ) : null
      )}

      {/* Playback position */}
      {cursor && (
        <Marker position={[cursor.lat, cursor.lng]} icon={iconVehicle} zIndexOffset={600}>
          <Tooltip direction="top" offset={[0, -12]}>
            {fmtTime(new Date(cursor.t).toISOString())} · {Math.round(cursor.speed)} km/h
          </Tooltip>
        </Marker>
      )}

      {/* Start / end — from the first and last records, never the visual direction */}
      {start && (
        <Marker position={[start.lat, start.lng]} icon={iconS} zIndexOffset={900} keyboard>
          <Tooltip direction="top" offset={[0, -16]} permanent={false}>
            Starting Point · {fmtTime(new Date(start.t).toISOString())}
          </Tooltip>
        </Marker>
      )}
      {end && (
        <Marker position={[end.lat, end.lng]} icon={iconE} zIndexOffset={900} keyboard>
          <Tooltip direction="top" offset={[0, -16]} permanent={false}>
            Ending Point · {fmtTime(new Date(end.t).toISOString())}
          </Tooltip>
        </Marker>
      )}
    </MapContainer>
  );
}
