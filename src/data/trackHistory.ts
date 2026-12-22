import type { Vehicle } from "@/types/fleet";
import { SIM_NOW_MS, hashString } from "./vehicles";
import { haversineKm, mulberry32 as rng, randInt } from "./sim";
import {
  PLACES,
  PLACE_BY_ID,
  type NetworkRoute,
  type Place,
  nearestPlace,
  pointAtMetres,
  polylineLengthM,
  projectOntoPolyline,
} from "./roadNetwork";
import { resolveRoute, routeAssignment } from "./routeAssignment";

/*
 * VEHICLE TRIP GENERATION
 *
 * `buildTrackHistory()` is the single source of GPS records for the Track
 * module. There is no historical GPS store connected, so the records are
 * SYNTHESISED — but not shared: every plate gets its own origin, destination,
 * road path, timing profile and stop pattern, all derived deterministically
 * from its registration number.
 *
 * PIPELINE (each stage is independent and replaceable)
 *
 *   1. ASSIGNMENT   plate -> unique origin/destination pair  (`routeAssignment`)
 *   2. GEOMETRY     O-D pair -> road-following polyline      (`roadNetwork.routeBetween`)
 *   3. PROFILE      plate -> cruise speed, sampling, dwells  (`tripProfile`)
 *   4. RECORDS      geometry + profile -> GpsRecord[]        (`buildJourney`)
 *   5. STOPS        records -> TrackStop[]                   (`detectStops`)
 *   6. STATISTICS   records + stops -> trip totals           (`buildTrackHistory`)
 *
 * To switch to the real API, replace stage 4 with
 *   GET /api/v1/vehicles/{plate}/track?from=…&to=…
 * Stages 5 and 6 keep working unchanged, because they only read records.
 */

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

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
  /** Origin/destination place ids, so the UI can label the trip precisely. */
  fromId: string;
  toId: string;
  /** Named roads the trip used, e.g. ["GST Road (NH-45)", "ECR (SH-49)"]. */
  roads: string[];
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
  /** The vehicle's assigned corridor for this trip. */
  route: { from: Place; to: Place; roads: string[] };
}

/* Stage 1 (assignment) and stage 2 (geometry) live in `routeAssignment.ts`
   and `roadNetwork.ts`, so this module only turns an assignment into records. */

/* ------------------------------------------------------------------ */
/* Stage 3 — per-vehicle driving profile                               */
/* ------------------------------------------------------------------ */

export type VehicleKind = "heavy" | "light" | "bus";

interface TripProfile {
  kind: VehicleKind;
  /** Free-flow cruise speed in km/h. */
  cruiseKmh: number;
  /** Minimum / maximum speed actually driven, km/h. */
  minKmh: number;
  maxKmh: number;
  /** Minutes between fixes. */
  sampleMin: number;
  /** Dwell durations used for stops, in minutes. */
  dwellChoices: number[];
  /** How many stops this vehicle tends to make. */
  stopCount: number;
  /** Chance a stop is a long loading/unloading halt. */
  heavyStopChance: number;
  /** Number of GPS outages to inject. */
  gaps: number;
  /** Factor applied to the free-flow travel time (traffic). */
  traffic: number;
}

const VEHICLE_TYPE_KIND: Record<string, VehicleKind> = {
  "Container Truck": "heavy",
  "Tipper Truck": "heavy",
  Tanker: "heavy",
  "Mini Truck": "light",
  "Cargo Van": "light",
  "Passenger Bus": "bus",
};

/** Build the driving profile for a plate + vehicle type. Deterministic. */
export function tripProfile(v: Vehicle): TripProfile {
  const rand = rng(hashString(`${v.plate}-profile`));
  const kind = VEHICLE_TYPE_KIND[v.type] ?? "light";

  /* Heavy trucks cruise slower and dwell longer; vans run faster with shorter
     stops; buses sit in between with frequent passenger stops. */
  const spec =
    kind === "heavy"
      ? { cruise: [34, 46], max: [62, 82], sample: [3, 5], stopCount: [1, 3], dwell: [6, 9, 12, 16, 22] }
      : kind === "bus"
        ? { cruise: [30, 42], max: [58, 74], sample: [2, 4], stopCount: [2, 4], dwell: [4, 6, 8, 11, 14] }
        : { cruise: [42, 56], max: [72, 96], sample: [2, 4], stopCount: [1, 3], dwell: [4, 7, 10, 13, 18] };

  const pick = (range: number[]) => range[0] + (range[1] - range[0]) * rand();

  return {
    kind,
    cruiseKmh: Math.round(pick(spec.cruise)),
    minKmh: 0,
    maxKmh: Math.round(pick(spec.max)),
    sampleMin: randInt(rand, spec.sample[0], spec.sample[1]),
    dwellChoices: spec.dwell,
    stopCount: randInt(rand, spec.stopCount[0], spec.stopCount[1]),
    heavyStopChance: kind === "heavy" ? 0.55 : 0.25,
    gaps: rand() < 0.45 ? 1 : 0,
    traffic: 0.92 + rand() * 0.34,
  };
}

/* ------------------------------------------------------------------ */
/* Stage 4 — GPS record synthesis                                       */
/* ------------------------------------------------------------------ */

/** Speed at which a fix counts as "moving" (km/h). */
const MOVING_KMH = 3;

/** Two consecutive slow fixes at least this far apart start a stop. */
const STOP_MIN_MINUTES = 4;

interface StopPlan {
  atM: number;
  dwellMin: number;
  label: string;
}

/** Label a stop by the nearest place on the ground, so names are real. */
function stopLabel(lat: number, lng: number, avoid: string[]): string {
  const near = nearestPlace(lat, lng);
  const alternatives = [near.name, `${near.name} Junction`, `${near.district} Depot`, `${near.name} Toll`];
  for (const a of alternatives) if (!avoid.includes(a)) return a;
  return `${near.name} ${avoid.length + 1}`;
}

/**
 * Plan stops at plausible fractions of the route: never at the very start (that
 * is departure, not a stop) and never within ~1.5 km of the destination.
 */
function planStops(totalM: number, profile: TripProfile, rand: () => number): StopPlan[] {
  const stops: StopPlan[] = [];
  const used: number[] = [];
  const count = profile.stopCount;

  for (let i = 0; i < count; i++) {
    /* Spread stops across 15%..88% of the route. */
    let atM = totalM * (0.15 + rand() * 0.73);
    let guard = 0;
    while (used.some((u) => Math.abs(u - atM) < totalM * 0.08) && guard++ < 24) {
      atM = totalM * (0.15 + rand() * 0.73);
    }
    used.push(atM);
    const dwellMin = profile.dwellChoices[randInt(rand, 0, profile.dwellChoices.length - 1)];
    stops.push({ atM, dwellMin, label: "" });
  }
  stops.sort((a, b) => a.atM - b.atM);
  return stops;
}

/**
 * Synthesise the GPS records for one journey along `route`.
 *
 * The vehicle is advanced along the polyline at its own cruise speed, sampled on
 * its own interval, with its own dwells and outage. Braking/acceleration is
 * modelled so speed never jumps from cruise to zero in one sample, and the
 * resulting fix speeds are what every statistic is computed from.
 */
function buildJourney(
  v: Vehicle,
  route: NetworkRoute,
  profile: TripProfile,
  opts: { index: number; startMs: number; reverse: boolean }
): TrackJourney {
  const rand = rng(hashString(`${v.plate}-journey-${opts.index}-${route.from.id}-${route.to.id}`));
  const points = opts.reverse ? [...route.points].reverse() : route.points;
  const totalM = polylineLengthM(points);
  const totalKm = totalM / 1000;

  const planned = planStops(totalM, profile, rand);

  const records: GpsRecord[] = [];
  const outStops: TrackStop[] = [];
  const stepMin = profile.sampleMin;
  let t = opts.startMs;

  const pushAt = (atM: number, speed: number, ignition: boolean, gap = false) => {
    const p = pointAtMetres(points, atM);
    records.push({
      t,
      lat: p.lat,
      lng: p.lng,
      speed: Math.max(0, Math.round(speed)),
      ignition,
      satellites: gap ? 0 : rand() > 0.1 ? 6 + Math.round(rand() * 10) : 0,
      gap,
    });
  };

  pushAt(0, 0, true); // ignition on at the origin

  const gapFrac = 0.3 + rand() * 0.45;
  let gapDone = profile.gaps === 0;

  /* Candidate cruise speeds for the current segment, so the vehicle can dip for
     traffic or push on an open stretch without leaving its plausible band. */
  const band = (frac: number) => {
    const lo = Math.max(6, profile.cruiseKmh * 0.55);
    const hi = Math.min(profile.maxKmh, profile.cruiseKmh * 1.12);
    return lo + (hi - lo) * frac;
  };

  /* Distance already covered, in metres. Monotonic: the vehicle never moves
     backwards, which is what previously produced phantom 800-minute stops. */
  let lastAtM = 0;

  for (const stop of planned) {
    /* ---- Leg: origin or previous stop -> this stop ---- */
    let cursor = lastAtM;

    while (cursor < stop.atM - 1) {
      const remaining = stop.atM - cursor;
      /* Speed for this interval: cruise, dipping near the origin and the stop. */
      let speed = band(rand());
      const totalFrac = cursor / Math.max(1, totalM);
      if (totalFrac < 0.06) speed *= 0.55 + (totalFrac / 0.06) * 0.45;
      if (remaining < totalM * 0.05) speed *= 0.5 + (remaining / (totalM * 0.05)) * 0.5;
      if (rand() < 0.12) speed *= 0.72;
      if (rand() < 0.08) speed *= 1.12;

      const advanceM = (speed / 60) * stepMin * 1000;

      /* One GPS outage per journey: the tracker misses fixes while the vehicle
         keeps driving. The next record jumps forward ALONG THE SAME ROAD. */
      if (!gapDone && cursor / Math.max(1, totalM) >= gapFrac) {
        gapDone = true;
        const missing = 2 + Math.round(rand() * 4);
        t += missing * stepMin * 60_000;
        cursor = Math.min(stop.atM, cursor + advanceM * missing);
        pushAt(cursor, speed, true, true);
        continue;
      }

      t += stepMin * 60_000;
      cursor = Math.min(stop.atM, cursor + advanceM);
      pushAt(cursor, speed, true);
    }

    /* ---- Dwell: stationary fixes at the stop ---- */
    const arriveMs = t;
    const dwellFixes = Math.max(1, Math.round(stop.dwellMin / stepMin));
    for (let i = 0; i < dwellFixes; i++) {
      t += stepMin * 60_000;
      pushAt(stop.atM, 0, true);
    }
    const p = pointAtMetres(points, stop.atM);
    outStops.push({
      location: "",
      arriveMs,
      departMs: t,
      durationMin: Math.round((t - arriveMs) / 60_000),
      lat: p.lat,
      lng: p.lng,
    });
    lastAtM = stop.atM;
  }

  /* ---- Final leg: last stop -> destination ---- */
  while (lastAtM < totalM - 1) {
    let speed = band(rand());
    const remaining = totalM - lastAtM;
    if (remaining < totalM * 0.05) speed *= 0.5 + (remaining / (totalM * 0.05)) * 0.5;
    if (rand() < 0.12) speed *= 0.72;
    if (rand() < 0.08) speed *= 1.12;
    t += stepMin * 60_000;
    lastAtM = Math.min(totalM, lastAtM + (speed / 60) * stepMin * 1000);
    pushAt(lastAtM, speed, true);
  }

  /* Arrival: ignition off at the destination. */
  t += stepMin * 60_000;
  lastAtM = totalM;
  pushAt(totalM, 0, false);

  /* Label stops by the nearest real place now that positions are final. */
  const usedLabels: string[] = [];
  for (const st of outStops) {
    const near = nearestPlace(st.lat, st.lng);
    let label = near.name;
    if (usedLabels.includes(label)) label = stopLabel(st.lat, st.lng, usedLabels);
    usedLabels.push(label);
    st.location = label;
  }

  const journeyKm =
    Math.round(
      records.reduce(
        (sum, r, i) => (i === 0 ? 0 : sum + haversineKm(records[i - 1].lat, records[i - 1].lng, r.lat, r.lng)),
        0
      ) * 10
    ) / 10;

  return {
    id: `TJ-${v.plate.slice(-4)}-${opts.index + 1}`,
    startMs: records[0].t,
    endMs: records[records.length - 1].t,
    from: route.from.name,
    to: route.to.name,
    fromId: route.from.id,
    toId: route.to.id,
    roads: route.roads,
    distanceKm: journeyKm || Math.round(totalKm * 10) / 10,
    durationMin: Math.max(1, Math.round((records[records.length - 1].t - records[0].t) / 60_000)),
    maxSpeed: records.reduce((m, r) => Math.max(m, r.speed), 0),
    records,
    stops: outStops,
  };
}

/* ------------------------------------------------------------------ */
/* Stage 5 — stop detection                                             */
/* ------------------------------------------------------------------ */

/**
 * Detects stops from the GPS records themselves: a run of fixes where the
 * vehicle is stationary (speed <= MOVING_KMH) lasting STOP_MIN_MINUTES or more.
 * This is the source of truth for "Total Stops", so the metric and the map
 * markers can never disagree.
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

    const prev = stops[stops.length - 1];
    if (prev && haversineKm(prev.lat, prev.lng, lat, lng) * 1000 < mergeM) {
      prev.departMs = runEnd.t;
      prev.durationMin = Math.round((prev.departMs - prev.arriveMs) / 60_000);
      return;
    }

    const near = nearestPlace(lat, lng);
    stops.push({
      location: near.name,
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

/* ------------------------------------------------------------------ */
/* Stage 6 — statistics + public entry points                           */
/* ------------------------------------------------------------------ */

interface BuildOptions {
  windowStartMs: number;
  windowEndMs: number;
}

const DAY_MS = 24 * 60 * 60_000;

/** Local midnight (Asia/Kolkata offset applied by the caller's Date). */
function dayIndexFor(ms: number): number {
  return Math.floor(ms / DAY_MS);
}

/**
 * Historical track for a vehicle over the requested window.
 *
 * The window is split into whole days and each day gets its own corridor from
 * the vehicle's assignment (same O-D for the same day ⇒ stable identity; a
 * different day rotates to another unique corridor, which is how a multi-day
 * window accumulates several journeys). Every journey is built at relative
 * t = 0 and shifted into its day, so segment rounding can never truncate it.
 */
export function buildTrackHistory(v: Vehicle, opts?: Partial<BuildOptions>): TrackHistory {
  const windowEndMs = opts?.windowEndMs ?? SIM_NOW_MS;
  const windowStartMs = opts?.windowStartMs ?? windowEndMs - DAY_MS;

  const profile = tripProfile(v);
  const journeys: TrackJourney[] = [];

  const firstDay = dayIndexFor(windowStartMs);
  const lastDay = dayIndexFor(windowEndMs);
  const dayCount = Math.max(1, lastDay - firstDay + 1);

  /* Cap the number of journeys so a 30-day filter cannot generate hundreds of
     records per vehicle; the most recent days are the interesting ones. */
  const maxJourneys = Math.min(dayCount, 7);
  const startDay = lastDay - maxJourneys + 1;

  for (let d = startDay; d <= lastDay; d++) {
    const dayStart = d * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    /* Alternate direction per trip so a vehicle does not always run the same way. */
    const reverse = (hashString(`${v.plate}:${d}:dir`) & 1) === 1;
    const rotation = ((d % 1000) + 1000) % 1000;
    const { route } = resolveRoute(v.plate, rotation, reverse);

    /* Build the journey at relative time, then place it inside the day. */
    const probe = buildJourney(v, route, profile, { index: d, startMs: 0, reverse });
    const span = probe.endMs - probe.startMs;

    /* Start somewhere in the working day (06:00–14:00 local-ish) and clip to the
       window so nothing spills outside the range the operator asked for. */
    const rand = rng(hashString(`${v.plate}:${d}:slot`));
    const workStart = dayStart + Math.round(6 * 60 * 60_000 + rand() * 8 * 60 * 60_000);
    let offset = workStart;

    const hardStart = Math.max(dayStart, windowStartMs);
    const hardEnd = Math.min(dayEnd, windowEndMs);
    if (offset + span > hardEnd) offset = Math.max(hardStart, hardEnd - span - 5 * 60_000);
    if (offset < hardStart) offset = hardStart;
    if (offset + span < hardStart || offset > hardEnd) continue;

    const shifted: TrackJourney = {
      ...probe,
      startMs: probe.startMs + offset,
      endMs: probe.endMs + offset,
      records: probe.records.map((r) => ({ ...r, t: r.t + offset })),
      stops: probe.stops.map((s) => ({ ...s, arriveMs: s.arriveMs + offset, departMs: s.departMs + offset })),
    };
    /* Stops are detected per journey. Running detection over the concatenated
       records would treat the idle gap between two trips as one enormous stop. */
    shifted.stops = detectStops(shifted.records);
    journeys.push(shifted);
  }

  /* Chronological order, so records[0] is the first trip's start. */
  journeys.sort((a, b) => a.startMs - b.startMs);

  const records = journeys.flatMap((j) => j.records);
  const stops = journeys.flatMap((j) => j.stops);

  const startMs = records[0]?.t ?? windowStartMs;
  const endMs = records[records.length - 1]?.t ?? windowStartMs;
  const distanceKm = Math.round(journeys.reduce((s, j) => s + j.distanceKm, 0) * 10) / 10;
  const maxSpeed = records.reduce((m, r) => Math.max(m, r.speed), 0);
  const stoppageMin = stops.reduce((s, x) => s + x.durationMin, 0);

  /* Moving time is summed per journey (trip span minus its own stops). Using the
     whole-window elapsed time would fold the idle hours between trips into
     "driving", which is what made average speed collapse to ~3 km/h. */
  const drivingMin = Math.round(
    journeys.reduce((sum, j) => {
      const span = (j.endMs - j.startMs) / 60_000;
      const dwell = j.stops.reduce((d, st) => d + st.durationMin, 0);
      return sum + Math.max(0, span - dwell);
    }, 0)
  );
  const gpsGaps = records.filter((r) => r.gap).length;

  /* The corridor shown to the operator: the vehicle's most recent journey. */
  const primary = journeys[journeys.length - 1];

  return {
    plate: v.plate,
    window: { windowStartMs, windowEndMs },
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
    route: primary ? PLACE_ROUTE(primary) : PLACE_ROUTE_FALLBACK(v.plate),
  };
}

function PLACE_ROUTE(j: TrackJourney) {
  return {
    from: PLACE_BY_ID.get(j.fromId) ?? PLACES[0],
    to: PLACE_BY_ID.get(j.toId) ?? PLACES[1],
    roads: j.roads,
  };
}

function PLACE_ROUTE_FALLBACK(plate: string) {
  const a = routeAssignment(plate);
  return { from: a.from, to: a.to, roads: [] as string[] };
}

/**
 * Live snapshot for a vehicle: a short trail of recent fixes along its assigned
 * corridor, ending at its current reported position.
 *
 * The position is snapped onto the same road network the history uses, so a
 * vehicle's live marker and its historical route describe the same corridor.
 */
export function buildLiveTrack(v: Vehicle): TrackHistory {
  const now = Date.now();
  const rand = rng(hashString(`${v.plate}-live`));
  const profile = tripProfile(v);

  const { route } = resolveRoute(v.plate, 0, v.heading > 180);
  const points = v.heading > 180 ? [...route.points].reverse() : route.points;
  const totalM = polylineLengthM(points);

  /* The trail must END at the position the vehicle actually reports, so the live
     card, the marker and the trail can never disagree. `simPosition` is the same
     function the fleet dataset used to place the vehicle. */
  const here = { lat: v.lat, lng: v.lng };
  const projected = projectOntoPolyline(points, v.lat, v.lng);
  const atM = projected ? projected.atM : totalM * 0.5;

  /* A short trail behind the current position, sampled on the vehicle's own
     interval, so the Live page can draw a plausible recent path. */
  const records: GpsRecord[] = [];
  const trailFixes = 8;
  for (let i = trailFixes; i >= 0; i--) {
    const backM = Math.max(0, atM - i * (profile.cruiseKmh / 60) * profile.sampleMin * 1000);
    const p = i === 0 ? here : pointAtMetres(points, backM);
    records.push({
      t: now - i * profile.sampleMin * 60_000,
      lat: p.lat,
      lng: p.lng,
      /* A stationary vehicle must not report motion in its own trail. */
      speed: v.status === "driving" ? (i === 0 ? v.speed : Math.max(0, profile.cruiseKmh + Math.round((rand() - 0.5) * 16))) : 0,
      ignition: v.ignition,
      satellites: 6 + Math.round(rand() * 8),
      gap: false,
    });
  }

  return {
    plate: v.plate,
    window: { windowStartMs: now, windowEndMs: now },
    journeys: [],
    records,
    startMs: now,
    endMs: now,
    distanceKm: 0,
    maxSpeed: Math.max(v.speed, ...records.map((r) => r.speed)),
    avgSpeed: v.speed,
    drivingMin: 0,
    stoppageMin: 0,
    stops: [],
    gaps: 0,
    gpsGaps: 0,
    incomplete: v.ignition,
    simulated: true,
    live: true,
    route: { from: route.from, to: route.to, roads: route.roads },
  };
}

/** Re-exported so existing importers keep working. */
export { haversineKm };
export { MOVING_KMH, STOP_MIN_MINUTES };
