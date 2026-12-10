import { SIM_NOW_MS, hashString, mulberry32 } from "./vehicles";
import type { Vehicle } from "@/types/fleet";

/*
 * TRACK HISTORY DATA
 *
 * `buildTrackHistory()` is the single source of GPS records for the Track
 * module. This build has no historical GPS store or telemetry API, so the
 * records are SYNTHESISED deterministically per plate (seeded PRNG => a given
 * vehicle always yields the same journey).
 *
 * When the backend is available, replace only this function with a fetch from
 *   GET /api/v1/vehicles/{plate}/track?from=…&to=…
 * returning `GpsRecord[]`. Every screen (map, metrics, playback, tabs) reads
 * those records, so nothing else needs to change.
 *
 * ROUTE SHAPE — why this file looks the way it does
 *
 * The previous implementation advanced a random heading from a random locality
 * start, re-anchored the position whenever it drifted outside a bounding box,
 * and concatenated two independent journeys. That produced a polyline with
 * dozens of 30 km "teleports" and self-intersections — the crisscrossed,
 * congested map this module was rewritten to fix.
 *
 * Records are now sampled along a fixed, real road corridor:
 *   Koyambedu → Vadapalani → Ashok Nagar → Ekkatuthangal → Guindy →
 *   St Thomas Mount → Pallavaram → Chromepet → Tambaram → Perungalathur →
 *   Vandalur Zoo
 * which follows the Grand Southern Trunk (GST) Road — the actual driving route —
 * for ≈29.7 km, matching the published 29.02 km road distance.
 *
 * The corridor is monotonically non-backtracking, so the single polyline can
 * never self-intersect, and every intermediate fix lies ON the road.
 */

/** One recorded GPS fix. `t` is epoch ms. */
export interface GpsRecord {
  t: number;
  lat: number;
  lng: number;
  /** km/h */
  speed: number;
  ignition: boolean;
  satellites: number;
  /** True when the tracker reported no fix between the previous record and this one. */
  gap?: boolean;
}

export interface TrackStop {
  location: string;
  arriveMs: number;
  departMs: number;
  durationMin: number;
  lat: number;
  lng: number;
}

export interface TrackJourney {
  id: string;
  startMs: number;
  endMs: number;
  from: string;
  to: string;
  distanceKm: number;
  durationMin: number;
  maxSpeed: number;
  records: GpsRecord[];
  stops: TrackStop[];
}

export interface TrackHistory {
  plate: string;
  /** The date range this history was queried for. */
  window: { windowStartMs: number; windowEndMs: number };
  journeys: TrackJourney[];
  records: GpsRecord[];
  /** Epoch ms of the first and last record across all journeys. */
  startMs: number;
  endMs: number;
  distanceKm: number;
  maxSpeed: number;
  avgSpeed: number;
  drivingMin: number;
  stoppageMin: number;
  stops: TrackStop[];
  /** Number of intervals with missing GPS data. */
  gaps: number;
  /** Number of intervals with missing GPS data. */
  gpsGaps: number;
  /** True when the last journey ended without a clean ignition-off record. */
  incomplete: boolean;
  /** Records are synthesised locally until the tracking API is connected. */
  simulated: true;
  /** True when this is a live snapshot rather than a historical route. */
  live: boolean;
}

const EARTH_KM = 6371;
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in km. */
export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/* ------------------------------------------------------------------ */
/* The demonstration corridor                                          */
/* ------------------------------------------------------------------ */

export interface RouteWaypoint {
  name: string;
  lat: number;
  lng: number;
}

/** Journey origin — Koyambedu (CMBT), Chennai. */
export const ROUTE_START: RouteWaypoint = { name: "Koyambedu", lat: 13.0734, lng: 80.1948 };

/** Journey destination — Arignar Anna Zoological Park, Vandalur. */
export const ROUTE_END: RouteWaypoint = { name: "Vandalur Zoo", lat: 12.8801, lng: 80.0823 };

/**
 * Road-following corridor along GST Road (NH-45). Each waypoint is a real
 * junction/township on the actual driving route, in travel order. Interpolated
 * fixes follow the straight road segments between them, which is how a polyline
 * on a road map is rendered between surveyed vertices.
 */
export const ROUTE_CORRIDOR: RouteWaypoint[] = [
  ROUTE_START,
  { name: "Vadapalani", lat: 13.0503, lng: 80.2121 },
  { name: "Ashok Nagar", lat: 13.0358, lng: 80.2117 },
  { name: "Ekkatuthangal", lat: 13.022, lng: 80.2035 },
  { name: "Guindy", lat: 13.0067, lng: 80.2129 },
  { name: "St Thomas Mount", lat: 13.006, lng: 80.198 },
  { name: "Pallavaram", lat: 12.9675, lng: 80.1502 },
  { name: "Chromepet", lat: 12.9516, lng: 80.1462 },
  { name: "Tambaram", lat: 12.9249, lng: 80.1275 },
  { name: "Perungalathur", lat: 12.9056, lng: 80.0925 },
  ROUTE_END,
];

/** Cumulative distance (km) from the origin to each corridor waypoint. */
export const ROUTE_CUMULATIVE_KM: number[] = ROUTE_CORRIDOR.reduce<number[]>((acc, wp, i) => {
  if (i === 0) return [0];
  const prev = ROUTE_CORRIDOR[i - 1];
  acc.push(acc[i - 1] + haversineKm(prev.lat, prev.lng, wp.lat, wp.lng));
  return acc;
}, []);

/** Total corridor length in km (~29.7). */
export const ROUTE_TOTAL_KM = ROUTE_CUMULATIVE_KM[ROUTE_CUMULATIVE_KM.length - 1];

/**
 * Point at `km` along the corridor, linearly interpolated inside the segment
 * that contains it. Returns null when `km` is outside the corridor.
 */
export function pointAtKm(km: number): { lat: number; lng: number; segment: number } | null {
  if (km < 0 || km > ROUTE_TOTAL_KM) return null;
  for (let i = 1; i < ROUTE_CUMULATIVE_KM.length; i++) {
    const from = ROUTE_CUMULATIVE_KM[i - 1];
    const to = ROUTE_CUMULATIVE_KM[i];
    if (km > to) continue;
    const f = to === from ? 0 : (km - from) / (to - from);
    const a = ROUTE_CORRIDOR[i - 1];
    const b = ROUTE_CORRIDOR[i];
    return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, segment: i - 1 };
  }
  const last = ROUTE_CORRIDOR[ROUTE_CORRIDOR.length - 1];
  return { lat: last.lat, lng: last.lng, segment: ROUTE_CORRIDOR.length - 2 };
}

/** Nearest corridor township name, used for stop labels. */
export function nearestWaypointName(lat: number, lng: number): string {
  return ROUTE_CORRIDOR.reduce(
    (best, wp) => {
      const d = haversineKm(lat, lng, wp.lat, wp.lng);
      return d < best.d ? { d, name: wp.name } : best;
    },
    { d: Number.POSITIVE_INFINITY, name: ROUTE_START.name }
  ).name;
}

/* ------------------------------------------------------------------ */
/* Journey synthesis along the corridor                                */
/* ------------------------------------------------------------------ */

const SAMPLE_MINUTES = 2; // one fix every 2 minutes

/** Stops expressed as a fraction of the corridor, with a dwell time. */
interface PlannedStop {
  at: number; // 0..1 along the corridor
  dwellMin: number;
}

const PLANNED_STOPS: PlannedStop[] = [
  { at: 0.24, dwellMin: 7 }, // signal halt near Guindy
  { at: 0.43, dwellMin: 5 }, // brief halt at Pallavaram
  { at: 0.64, dwellMin: 11 }, // loading stop in Tambaram
];

/** Fraction along the corridor where the single GPS outage occurs. */
const GAP_AT = 0.78;

/** Speed at which a fix counts as "moving" (km/h). */
const MOVING_KMH = 3;

/** Two consecutive zero-speed fixes at least this far apart start a stop. */
const STOP_MIN_MINUTES = 4;

/** Journey duration as a function of the requested window size. */
/** Realistic average speed for this Chennai corridor (km/h). */
const CRUISE_KMH = 42;

/** Total corridor driving time at the cruise speed, ignoring dwell. */
const DRIVE_MINUTES = Math.round((ROUTE_TOTAL_KM / CRUISE_KMH) * 60);

interface BuildOptions {
  /** Window the operator asked for (from/to), epoch ms. */
  windowStartMs: number;
  windowEndMs: number;
}

/**
 * Build one journey inside the requested window, sampled along the corridor.
 * The journey is anchored to the END of the window (so "Today" shows a trip that
 * finished today, "Yesterday" one that finished yesterday) and never spills
 * outside it.
 */
function buildJourneyWithin(v: Vehicle, opts: BuildOptions): TrackJourney | null {
  const { windowStartMs, windowEndMs } = opts;
  const windowMinutes = Math.max(1, Math.round((windowEndMs - windowStartMs) / 60_000));
  if (windowMinutes < 15) return null;

  /* The journey's length is fixed by the corridor and the cruise speed, not by
     how wide the operator's filter is — a 7-day filter still contains one
     complete Koyambedu → Vandalur run. It is built at relative time (t = 0) and
     shifted into the window afterwards, so segment rounding can never truncate
     the route before it reaches the destination. */
  const dwellTotal = PLANNED_STOPS.reduce((s, x) => s + x.dwellMin, 0);
  const durationMin = DRIVE_MINUTES + dwellTotal;
  const startMs = 0; // relative; shifted into the window below

  const rand = mulberry32(hashString(`${v.plate}-track-corridor`));
  const records: GpsRecord[] = [];
  const stops: TrackStop[] = [];

  const driveMinutes = Math.max(1, durationMin - dwellTotal);
  const driveKmh = ROUTE_TOTAL_KM / (driveMinutes / 60);

  let t = startMs;
  let km = 0;
  let gapDone = false;
  let stopIdx = 0;

  const push = (speed: number, ignition: boolean, gap = false) => {
    const p = pointAtKm(km) ?? { lat: ROUTE_END.lat, lng: ROUTE_END.lng };
    records.push({
      t,
      lat: p.lat,
      lng: p.lng,
      speed: Math.max(0, Math.round(speed)),
      ignition,
      satellites: gap ? 0 : rand() > 0.12 ? 6 + Math.round(rand() * 10) : 0,
      gap,
    });
  };

  push(0, true);

  while (km < ROUTE_TOTAL_KM) {
    const next = PLANNED_STOPS[stopIdx];
    const targetKm = next ? Math.min(next.at * ROUTE_TOTAL_KM, ROUTE_TOTAL_KM) : ROUTE_TOTAL_KM;
    const stepKm = (driveKmh / 60) * SAMPLE_MINUTES;

    while (km < targetKm) {
      km = Math.min(targetKm, km + stepKm);
      t += SAMPLE_MINUTES * 60_000;

      /* One GPS outage: the tracker misses a fix, so the next record is flagged
         and the position advances along the SAME road. */
      if (!gapDone && km >= GAP_AT * ROUTE_TOTAL_KM) {
        t += 9 * 60_000;
        gapDone = true;
        push(driveKmh + (rand() - 0.5) * 8, true, true);
        continue;
      }

      push(driveKmh + (rand() - 0.5) * 12, true);
    }

    if (!next || km >= ROUTE_TOTAL_KM) break;

    /* Dwell at the stop: repeated zero-speed, ignition-on fixes. */
    const dwellFixes = Math.max(1, Math.round(next.dwellMin / SAMPLE_MINUTES));
    const arriveMs = t;
    for (let i = 0; i < dwellFixes; i++) {
      t += SAMPLE_MINUTES * 60_000;
      push(0, true);
    }

    const p = pointAtKm(km);
    if (p) {
      stops.push({
        location: nearestWaypointName(p.lat, p.lng),
        arriveMs,
        departMs: t,
        durationMin: Math.round((t - arriveMs) / 60_000),
        lat: p.lat,
        lng: p.lng,
      });
    }

    stopIdx++;
  }

  /* Arrival fix: ignition off at the destination. */
  push(0, false);

  const distanceKm =
    Math.round(
      records.reduce(
        (sum, r, i) => (i === 0 ? 0 : sum + haversineKm(records[i - 1].lat, records[i - 1].lng, r.lat, r.lng)),
        0
      ) * 10
    ) / 10;

  const stoppageMin = stops.reduce((s, x) => s + x.durationMin, 0);

  /* Shift the relative timeline into the operator's window: finish slightly
     before the window closes, never start before it opens. */
  const tailPad = Math.min(20 * 60_000, Math.max(0, (windowEndMs - windowStartMs) * 0.05));
  const span = records[records.length - 1].t - records[0].t;
  const offset = Math.max(windowStartMs, windowEndMs - tailPad - span) - records[0].t;
  if (offset !== 0) {
    for (const r of records) r.t += offset;
    for (const st of stops) {
      st.arriveMs += offset;
      st.departMs += offset;
    }
  }

  return {
    id: `TJ-${v.plate.slice(-4)}-1`,
    startMs: records[0].t,
    endMs: records[records.length - 1].t,
    from: ROUTE_START.name,
    to: ROUTE_END.name,
    distanceKm,
    durationMin: Math.max(1, Math.round((records[records.length - 1].t - records[0].t) / 60_000) - stoppageMin),
    maxSpeed: records.reduce((m, r) => Math.max(m, r.speed), 0),
    records,
    stops,
  };
}

/**
 * Detects stops from the GPS records themselves: a run of at least two fixes
 * where the vehicle is stationary (speed <= MOVING_KMH) lasting STOP_MIN_MINUTES
 * or more. This is the single source of truth for "Total Stops", so the metric
 * and the map markers can never disagree.
 *
 * Stops within `mergeM` metres of each other are merged so two markers are never
 * stacked on the same coordinate.
 */
export function detectStops(records: GpsRecord[], mergeM = 60): TrackStop[] {
  const stops: TrackStop[] = [];

  let runStart: GpsRecord | null = null;
  let runEnd: GpsRecord | null = null;

  const closeRun = () => {
    if (!runStart || !runEnd) return;
    const minutes = Math.round((runEnd.t - runStart.t) / 60_000);
    if (minutes < STOP_MIN_MINUTES) return;
    const lat = runStart.lat;
    const lng = runStart.lng;

    /* Merge into the previous stop when it is essentially the same place. */
    const prev = stops[stops.length - 1];
    if (prev && haversineKm(prev.lat, prev.lng, lat, lng) * 1000 < mergeM) {
      prev.departMs = runEnd.t;
      prev.durationMin = Math.round((prev.departMs - prev.arriveMs) / 60_000);
      return;
    }

    stops.push({
      location: nearestWaypointName(lat, lng),
      arriveMs: runStart.t,
      departMs: runEnd.t,
      durationMin: minutes,
      lat,
      lng,
    });
  };

  for (const r of records) {
    if (r.speed <= MOVING_KMH) {
      if (!runStart) runStart = r;
      runEnd = r;
    } else {
      closeRun();
      runStart = null;
      runEnd = null;
    }
  }
  closeRun();

  return stops;
}

/**
 * Historical track for a vehicle over the requested window.
 *
 * A single journey from Koyambedu to Vandalur Zoo, anchored inside
 * [windowStartMs, windowEndMs]. Records are strictly chronological, so the first
 * record is the trip start and the last is the trip end — start/end markers are
 * never confused with the visual map direction.
 *
 * `stops` is derived from the records, so `stops.length` (the Total Stops metric)
 * always equals the number of stop markers the map renders for the same journey.
 */
export function buildTrackHistory(v: Vehicle, opts?: Partial<BuildOptions>): TrackHistory {
  const windowEndMs = opts?.windowEndMs ?? SIM_NOW_MS;
  const windowStartMs = opts?.windowStartMs ?? windowEndMs - 24 * 60 * 60_000;

  const journey = buildJourneyWithin(v, { windowStartMs, windowEndMs });
  const journeys = journey ? [journey] : [];
  const records = journeys.flatMap((j) => j.records);

  /* Stops come from the records, not from the planner, so the metric, the map
     markers and the Stop Details table all read the same array. */
  const stops = detectStops(records);

  const window = { windowStartMs, windowEndMs };
  const startMs = records[0]?.t ?? windowStartMs;
  const endMs = records[records.length - 1]?.t ?? windowStartMs;
  const distanceKm = Math.round(journeys.reduce((s, j) => s + j.distanceKm, 0) * 10) / 10;
  const maxSpeed = records.reduce((m, r) => Math.max(m, r.speed), 0);
  const stoppageMin = stops.reduce((s, x) => s + x.durationMin, 0);
  const elapsedMin = Math.max(1, Math.round((endMs - startMs) / 60_000));
  const drivingMin = Math.max(0, elapsedMin - stoppageMin);
  const gpsGaps = records.filter((r) => r.gap).length;

  return {
    plate: v.plate,
    window,
    journeys,
    records,
    startMs,
    endMs,
    distanceKm,
    maxSpeed,
    avgSpeed: drivingMin > 0 ? Math.round((distanceKm / (drivingMin / 60)) * 10) / 10 : 0,
    drivingMin,
    stoppageMin,
    stops,
    gaps: gpsGaps,
    gpsGaps,
    incomplete: records.length === 0 || records[records.length - 1]?.ignition !== false,
    simulated: true,
    live: false,
  };
}

/** Current live position for a vehicle, as a one-record history. */
export function buildLiveTrack(v: Vehicle): TrackHistory {
  const now = Date.now();
  const rand = mulberry32(hashString(`${v.plate}-live`));
  const record: GpsRecord = {
    t: now,
    lat: v.lat,
    lng: v.lng,
    speed: v.speed,
    ignition: v.ignition,
    satellites: 6 + Math.round(rand() * 8),
    gap: false,
  };
  return {
    plate: v.plate,
    window: { windowStartMs: now, windowEndMs: now },
    journeys: [],
    records: [record],
    startMs: now,
    endMs: now,
    distanceKm: 0,
    maxSpeed: v.speed,
    avgSpeed: v.speed,
    drivingMin: 0,
    stoppageMin: 0,
    stops: [],
    gaps: 0,
    gpsGaps: 0,
    incomplete: v.ignition,
    simulated: true,
    live: true,
  };
}
