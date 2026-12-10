import { CHENNAI_CENTER, LOCALITIES, SIM_NOW_MS, hashString, mulberry32 } from "./vehicles";
import type { Vehicle } from "@/types/fleet";

/*
 * TRACK HISTORY DATA
 *
 * `buildTrackHistory()` is the single source of GPS records for the Track
 * module. It currently SYNTHESISES records deterministically per vehicle
 * (seeded PRNG, so a given plate always yields the same journey) because this
 * build has no historical GPS store or telemetry API.
 *
 * When the backend is available, replace only this function with a fetch from
 *   GET /api/v1/vehicles/{plate}/track?from=…&to=…
 * returning `GpsRecord[]`. Every screen (map, metrics, playback, tabs) reads
 * those records, so nothing else needs to change.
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

const nearestLocality = (lat: number, lng: number): string =>
  LOCALITIES.reduce(
    (best, l) => {
      const d = haversineKm(lat, lng, l.lat, l.lng);
      return d < best.d ? { d, name: l.name } : best;
    },
    { d: Number.POSITIVE_INFINITY, name: "Chennai" }
  ).name;

const RECORD_COUNT = 42;
const GAP_MINUTES = 30;

/** Builds one journey: a plausible loop out of and back into the Chennai area. */
function buildJourney(v: Vehicle, index: number, startMs: number): TrackJourney {
  const rand = mulberry32(hashString(`${v.plate}-track-${index}`));

  /* Start near the vehicle's current locality, drift east towards the coast. */
  const anchor = LOCALITIES[(hashString(v.plate) + index * 3) % LOCALITIES.length];
  let lat = anchor.lat + (rand() - 0.5) * 0.02;
  let lng = anchor.lng + (rand() - 0.5) * 0.02;
  let heading = rand() * 360;

  const records: GpsRecord[] = [];
  const stops: TrackStop[] = [];
  let t = startMs;
  let gapInserted = false;

  for (let i = 0; i < RECORD_COUNT; i++) {
    const isFirst = i === 0;
    const isLast = i === RECORD_COUNT - 1;

    /* Stop / parking episode: a short run of zero-speed, ignition-on fixes. */
    const stopHere = !isFirst && !isLast && i % 11 === 0;
    const speed = isFirst || isLast ? 0 : stopHere ? 0 : 18 + Math.round(rand() * 48);

    const record: GpsRecord = {
      t,
      lat,
      lng,
      speed,
      ignition: !isLast,
      satellites: rand() > 0.12 ? 6 + Math.round(rand() * 10) : 0,
      gap: false,
    };

    /* A missing-GPS gap: skip one interval and flag the next fix. */
    if (!gapInserted && i === 24) {
      t += GAP_MINUTES * 60_000;
      record.gap = true;
      gapInserted = true;
    }

    records.push(record);

    if (stopHere) {
      const arrive = t;
      const depart = t + (6 + Math.round(rand() * 14)) * 60_000;
      stops.push({
        location: nearestLocality(lat, lng),
        arriveMs: arrive,
        departMs: depart,
        durationMin: Math.round((depart - arrive) / 60_000),
        lat,
        lng,
      });
      t = depart;
      continue;
    }

    /* Advance the position for the next fix. */
    const stepKm = (speed / 3600) * 180; // 3-minute sampling interval
    heading = (heading + (rand() - 0.5) * 34 + 360) % 360;
    const rad = (heading * Math.PI) / 180;
    lat += (stepKm * Math.cos(rad)) / 111.32;
    lng += (stepKm * Math.sin(rad)) / (111.32 * Math.cos(toRad(lat)));

    /* Keep the journey inside the Chennai operating area. */
    if (lat < 12.86 || lat > 13.16 || lng < 80.08 || lng > 80.30) {
      lat = CHENNAI_CENTER[0] + (rand() - 0.5) * 0.08;
      lng = CHENNAI_CENTER[1] + (rand() - 0.5) * 0.08;
      heading = (heading + 180) % 360;
    }

    t += 180_000;
  }

  const distanceKm =
    Math.round(
      records.reduce((sum, r, i) => (i === 0 ? 0 : sum + haversineKm(records[i - 1].lat, records[i - 1].lng, r.lat, r.lng)), 0) * 10
    ) / 10;

  const stoppageMin = stops.reduce((s, x) => s + x.durationMin, 0);

  return {
    id: `TJ-${v.plate.slice(-4)}-${index + 1}`,
    startMs: records[0].t,
    endMs: records[records.length - 1].t,
    from: nearestLocality(records[0].lat, records[0].lng),
    to: nearestLocality(records[records.length - 1].lat, records[records.length - 1].lng),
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
 * Journeys are returned in chronological order; the first record of the first
 * journey is the trip start and the last record of the last journey is the trip
 * end, so start/end markers are never confused with the visual map direction.
 */
export function buildTrackHistory(v: Vehicle, journeyCount = 2): TrackHistory {
  const rand = mulberry32(hashString(`${v.plate}-track-plan`));

  /* Anchor the journeys to the dataset's reference day (09:00 local). */
  const dayStart = new Date(SIM_NOW_MS);
  dayStart.setUTCHours(3, 30, 0, 0); // 09:00 IST

  const journeys: TrackJourney[] = [];
  let cursor = dayStart.getTime();
  for (let i = 0; i < journeyCount; i++) {
    const j = buildJourney(v, i, cursor);
    journeys.push(j);
    cursor = j.endMs + (25 + Math.round(rand() * 40)) * 60_000;
  }

  const records = journeys.flatMap((j) => j.records);
  const stops = journeys.flatMap((j) => j.stops);
  const startMs = records[0]?.t ?? SIM_NOW_MS;
  const endMs = records[records.length - 1]?.t ?? SIM_NOW_MS;
  const distanceKm = Math.round(journeys.reduce((s, j) => s + j.distanceKm, 0) * 10) / 10;
  const maxSpeed = records.reduce((m, r) => Math.max(m, r.speed), 0);
  const stoppageMin = stops.reduce((s, x) => s + x.durationMin, 0);
  const elapsedMin = Math.max(1, Math.round((endMs - startMs) / 60_000));
  const drivingMin = Math.max(0, elapsedMin - stoppageMin);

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
    gpsGaps: records.filter((r) => r.gap).length,
    incomplete: records[records.length - 1]?.ignition !== false,
    simulated: true,
  };
}
