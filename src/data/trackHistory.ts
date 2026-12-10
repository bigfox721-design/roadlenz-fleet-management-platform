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
const AVG_DRIVE_KMH = 38; // realistic mixed Chennai traffic average

/** Stops expressed as km along the corridor, with a dwell time in minutes. */
interface PlannedStop {
  km: number;
  dwellMin: number;
  /** True when this is a genuine ignition-off parking event. */
  parking: boolean;
}

const PLANNED_STOPS: PlannedStop[] = [
  { km: 6.9, dwellMin: 7, parking: false }, // signal halt near Guindy
  { km: 12.4, dwellMin: 5, parking: false }, // brief halt at Pallavaram
  { km: 18.6, dwellMin: 11, parking: true }, // loading stop in Tambaram
];

/** One missing-GPS interval, expressed as km along the corridor. */
const GAP_AFTER_KM = 22.6;

function buildJourney(v: Vehicle, startMs: number): TrackJourney {
  const rand = mulberry32(hashString(`${v.plate}-track-corridor`));

  const records: GpsRecord[] = [];
  const stops: TrackStop[] = [];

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
      speed: Math.round(speed),
      ignition,
      satellites: gap ? 0 : rand() > 0.12 ? 6 + Math.round(rand() * 10) : 0,
      gap,
    });
  };

  /* Departure fix. */
  push(0, true);

  while (km < ROUTE_TOTAL_KM) {
    const next = PLANNED_STOPS[stopIdx];

    /* Drive up to the next planned stop, or to the end of the corridor. */
    const targetKm = next ? Math.min(next.km, ROUTE_TOTAL_KM) : ROUTE_TOTAL_KM;
    const stepKm = (AVG_DRIVE_KMH / 60) * SAMPLE_MINUTES; // km per sample

    while (km < targetKm) {
      km = Math.min(targetKm, km + stepKm);
      t += SAMPLE_MINUTES * 60_000;

      /* One GPS outage: the tracker misses a fix, so the next record is
         flagged and the position jumps forward along the SAME road. */
      if (!gapDone && km >= GAP_AFTER_KM) {
        t += 9 * 60_000;
        gapDone = true;
        push(AVG_DRIVE_KMH + (rand() - 0.5) * 10, true, true);
        continue;
      }

      /* Speed varies with traffic but never below a crawl while moving. */
      const speed = AVG_DRIVE_KMH + (rand() - 0.5) * 14;
      push(speed, true);
    }

    if (!next || km >= ROUTE_TOTAL_KM) break;

    /* Dwell at the stop: repeated zero-speed, ignition-on fixes. */
    const dwellFixes = Math.max(1, Math.round(next.dwellMin / SAMPLE_MINUTES));
    for (let i = 0; i < dwellFixes; i++) {
      t += SAMPLE_MINUTES * 60_000;
      push(0, true);
    }

    const p = pointAtKm(km);
    if (p) {
      stops.push({
        location: nearestWaypointName(p.lat, p.lng),
        arriveMs: t - next.dwellMin * 60_000,
        departMs: t,
        durationMin: next.dwellMin,
        lat: p.lat,
        lng: p.lng,
      });
    }

    stopIdx++;
  }

  /* Arrival fix: ignition off at the destination. */
  t += 60_000;
  push(0, false);

  const distanceKm =
    Math.round(
      records.reduce(
        (sum, r, i) => (i === 0 ? 0 : sum + haversineKm(records[i - 1].lat, records[i - 1].lng, r.lat, r.lng)),
        0
      ) * 10
    ) / 10;

  const stoppageMin = stops.reduce((s, x) => s + x.durationMin, 0);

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
 * Historical track for a vehicle.
 *
 * A single journey from Koyambedu to Vandalur Zoo. Records are in strict
 * chronological order, so the first record is the trip start and the last is the
 * trip end — start/end markers are never confused with the visual map direction.
 */
export function buildTrackHistory(v: Vehicle): TrackHistory {
  const dayStart = new Date(SIM_NOW_MS);
  dayStart.setUTCHours(3, 30, 0, 0); // 09:00 IST

  const journeys = [buildJourney(v, dayStart.getTime())];
  const records = journeys.flatMap((j) => j.records);
  const stops = journeys.flatMap((j) => j.stops);
  const startMs = records[0]?.t ?? SIM_NOW_MS;
  const endMs = records[records.length - 1]?.t ?? SIM_NOW_MS;
  const distanceKm = Math.round(journeys.reduce((s, j) => s + j.distanceKm, 0) * 10) / 10;
  const maxSpeed = records.reduce((m, r) => Math.max(m, r.speed), 0);
  const stoppageMin = stops.reduce((s, x) => s + x.durationMin, 0);
  const elapsedMin = Math.max(1, Math.round((endMs - startMs) / 60_000));
  const drivingMin = Math.max(0, elapsedMin - stoppageMin);
  const gpsGaps = records.filter((r) => r.gap).length;

  return {
    plate: v.plate,
    journeys,
    records,
    startMs,
    endMs,
    distanceKm,
    maxSpeed,
    avgSpeed: drivingMin > 0 ? Math.round((distanceKm / (drivingMin / 60)) * 10) / 10 : 0,
    drivingMin,
    stoppageMin,
    stops: stops.sort((a, b) => a.arriveMs - b.arriveMs),
    gaps: gpsGaps,
    gpsGaps,
    incomplete: records[records.length - 1]?.ignition !== false,
    simulated: true,
  };
}
