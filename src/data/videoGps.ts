import type { Vehicle } from "@/types/fleet";
import { buildTrackHistory, type GpsRecord } from "./trackHistory";
import { nearestPlace } from "./roadNetwork";
import { SIM_NOW_MS } from "./vehicles";

/*
 * GPS MONITOR HISTORY — per-vehicle query layer
 *
 * This is where the filtering lives. A row only ever exists because a specific
 * vehicle produced it, so an unfiltered table cannot leak another vehicle's
 * record: there is no fleet-wide row list to accidentally render.
 *
 * Two record sources, and they are labelled differently because they differ:
 *
 *   CURRENT fix — the vehicle's live telemetry (coordinates, speed, timestamp,
 *                 status) straight from the fleet feed. Real application state.
 *   HISTORY     — the vehicle's recorded trail from `buildTrackHistory`, which
 *                 this build synthesises locally. Every one of those rows is
 *                 marked `simulated` and the UI badges it, so an operator is
 *                 never shown invented history as if it were recorded.
 */

export type GpsRecordKind = "current" | "history";

export interface GpsHistoryRow {
  plate: string;
  company: string;
  grouping: string;
  /** Camera lines in operation for this vehicle. */
  lines: number;
  gpsMs: number;
  lat: number;
  lng: number;
  speed: number;
  /** Compass bearing, 0–359. */
  heading: number;
  location: string;
  status: Vehicle["status"];
  ignition: boolean;
  kind: GpsRecordKind;
  /** True when this row comes from locally synthesised history. */
  simulated: boolean;
}

/** Heading from one fix to the next; 0 when there is no movement. */
function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

export const COMPASS_16 = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
] as const;

export function compassPoint(heading: number): string {
  return COMPASS_16[Math.round(((heading % 360) + 360) % 360 / 22.5) % 16];
}

/**
 * GPS rows for exactly the vehicles handed in.
 *
 * Passing an empty list returns an empty list — this function has no path that
 * widens the scope to the whole fleet.
 */
export function gpsRowsFor(
  vehicles: Vehicle[],
  channelsFor: (plate: string) => number,
  windowMs = 6 * 60 * 60_000
): GpsHistoryRow[] {
  const rows: GpsHistoryRow[] = [];

  for (const v of vehicles) {
    const history = buildTrackHistory(v, { windowEndMs: SIM_NOW_MS, windowStartMs: SIM_NOW_MS - windowMs });
    const recs: GpsRecord[] = history.records;

    /* Recorded trail first (oldest → newest), labelled by the nearest real
       place so the Location column is consistent with the Track module. */
    recs.forEach((r, i) => {
      const next = recs[i + 1];
      rows.push({
        plate: v.plate,
        company: v.company,
        grouping: v.type,
        lines: channelsFor(v.plate),
        gpsMs: r.t,
        lat: r.lat,
        lng: r.lng,
        speed: Math.round(r.speed),
        heading: next ? bearing(r, next) : v.heading,
        location: nearestPlace(r.lat, r.lng).name,
        status: r.speed > 3 ? (v.status === "alarm" ? "alarm" : "driving") : "parked",
        ignition: r.ignition,
        kind: "history",
        simulated: true,
      });
    });

    /* The latest fix the fleet feed actually reports last, so the newest row is
       always the vehicle's current position and cannot be stale history. */
    rows.push({
      plate: v.plate,
      company: v.company,
      grouping: v.type,
      lines: channelsFor(v.plate),
      gpsMs: Date.parse(v.gpsTime) || SIM_NOW_MS,
      lat: v.lat,
      lng: v.lng,
      speed: Math.round(v.speed),
      heading: v.heading,
      location: v.location,
      status: v.status,
      ignition: v.ignition,
      kind: "current",
      simulated: false,
    });
  }

  /* Newest first, and stable between vehicles at the same instant. */
  return rows.sort((a, b) => b.gpsMs - a.gpsMs || a.plate.localeCompare(b.plate));
}

/** Distance and stop summary for the selected vehicle heading. */
export function gpsSummary(rows: GpsHistoryRow[]): {
  count: number;
  simulatedCount: number;
  maxSpeed: number;
  avgSpeed: number;
  stops: number;
  firstMs: number | null;
  lastMs: number | null;
} {
  if (rows.length === 0) {
    return { count: 0, simulatedCount: 0, maxSpeed: 0, avgSpeed: 0, stops: 0, firstMs: null, lastMs: null };
  }
  const times = rows.map((r) => r.gpsMs);
  let stops = 0;
  /* A stop = a stationary fix following a moving fix. */
  const ordered = [...rows].sort((a, b) => a.gpsMs - b.gpsMs);
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i].speed === 0 && ordered[i - 1].speed > 0) stops++;
  }
  const speeds = rows.map((r) => r.speed);
  return {
    count: rows.length,
    simulatedCount: rows.filter((r) => r.simulated).length,
    maxSpeed: Math.max(...speeds),
    avgSpeed: Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length),
    stops,
    firstMs: Math.min(...times),
    lastMs: Math.max(...times),
  };
}

/** CSV for the rows currently on screen (already filtered and sorted). */
export function gpsHistoryToCsv(rows: GpsHistoryRow[]): string {
  const head = [
    "GPS Time",
    "Vehicle Number",
    "Company",
    "Grouping",
    "Lines",
    "Speed (km/h)",
    "Location",
    "Longitude",
    "Latitude",
    "Direction",
    "Status",
    "Source",
  ];
  const body = rows.map((r) =>
    [
      new Date(r.gpsMs).toISOString(),
      r.plate,
      r.company,
      r.grouping,
      r.lines,
      r.speed,
      r.location,
      r.lng.toFixed(5),
      r.lat.toFixed(5),
      `${compassPoint(r.heading)} ${r.heading}°`,
      r.status,
      r.kind === "current" ? "Live fix" : "Simulated history",
    ]
      .map((c) => `"${String(c).replace(/"/g, '""')}"`)
      .join(",")
  );
  return [head.join(","), ...body].join("\n");
}
