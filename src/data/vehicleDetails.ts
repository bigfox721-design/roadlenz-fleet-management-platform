import type { AlarmPriority, Vehicle } from "@/types/fleet";
import { compass, fmtDateTime, fmtHm } from "@/lib/format";
import { GEOFENCES, LOCALITIES, SIM_NOW_MS, hashString, mulberry32 } from "./vehicles";

/* Structured detail records for the vehicle information tabs.
 * Device / MDVR / SD-card values are simulated until the gateway API is connected. */

export interface KV {
  label: string;
  value: string;
}

const digits = (rand: () => number, n: number) =>
  Array.from({ length: n }, () => Math.floor(rand() * 10)).join("");

export function formatMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h} h ${String(m).padStart(2, "0")} m`;
}

function distKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function nearestGeofence(v: Vehicle) {
  let best = GEOFENCES[0];
  let bestKm = Number.POSITIVE_INFINITY;
  for (const g of GEOFENCES) {
    const d = distKm(v.lat, v.lng, g.lat, g.lng);
    if (d < bestKm) {
      bestKm = d;
      best = g;
    }
  }
  return { name: best.name, inside: bestKm * 1000 <= best.radiusM, distanceKm: bestKm };
}

export function overviewFacts(v: Vehicle): KV[] {
  const rand = mulberry32(hashString(`${v.plate}-ov`));
  const offline = v.status === "offline";
  const distance = offline ? 0 : 60 + Math.round(rand() * 240);
  const drivingMin = offline ? 0 : Math.round((distance / 32) * 60);
  const idleMin = offline ? 0 : 35 + Math.round(rand() * 90);
  const trips = offline ? 0 : 2 + Math.round(rand() * 3);
  const gf = nearestGeofence(v);
  return [
    { label: "Driver", value: v.driver },
    { label: "Vehicle Type", value: v.type },
    { label: "Last Seen", value: fmtDateTime(v.lastSeen) },
    { label: "Geofence", value: gf.inside ? gf.name : `Outside · ${gf.name}` },
    { label: "Distance Today", value: `${distance} km` },
    { label: "Driving Time", value: formatMinutes(drivingMin) },
    { label: "Idle Time", value: formatMinutes(idleMin) },
    { label: "Trips Today", value: String(trips) },
  ];
}

export function deviceFacts(v: Vehicle): KV[] {
  const rand = mulberry32(hashString(`${v.deviceNo}-dev`));
  return [
    { label: "Device Model", value: "RL-MDVR 4CH Pro" },
    { label: "Device No.", value: v.deviceNo },
    { label: "Firmware", value: "v3.2.18 (build 0417)" },
    { label: "IMEI", value: `86${digits(rand, 13)}` },
    { label: "SIM / MSISDN", value: `+91 98${digits(rand, 8)}` },
    { label: "Protocol", value: "JT/T 808-2019 (simulated)" },
    { label: "Network / APN", value: "4G LTE · Airtel" },
    { label: "Power Supply", value: `12–24 V · Backup ${92 + Math.round(rand() * 7)}%` },
  ];
}

export function gpsFacts(v: Vehicle): KV[] {
  const rand = mulberry32(hashString(`${v.plate}-gps`));
  return [
    { label: "Latitude", value: `${v.lat.toFixed(6)}° N` },
    { label: "Longitude", value: `${v.lng.toFixed(6)}° E` },
    { label: "Altitude", value: `${6 + Math.round(rand() * 14)} m` },
    { label: "HDOP", value: (0.8 + rand() * 0.6).toFixed(1) },
    { label: "Satellites", value: v.satellites > 0 ? `${v.satellites} in view` : "No fix" },
    { label: "Fix Type", value: v.satellites > 0 ? "3D fix · WGS-84" : "Acquiring" },
    { label: "Last Fix", value: fmtDateTime(v.gpsTime) },
    { label: "Heading", value: `${v.heading}° ${compass(v.heading)}` },
  ];
}

export interface SdCardInfo {
  inserted: boolean;
  recording: boolean;
  capacityGb: number;
  usedGb: number;
  availableGb: number;
  usedPct: number;
  availablePct: number;
  health: string;
  fileSystem: string;
  retentionDays: number;
}

function buildSd(inserted: boolean, recording: boolean, capacityGb: number, usedGb: number, retentionDays: number): SdCardInfo {
  const availableGb = Math.round((capacityGb - usedGb) * 10) / 10;
  return {
    inserted,
    recording,
    capacityGb,
    usedGb,
    availableGb,
    usedPct: Math.round((usedGb / capacityGb) * 100),
    availablePct: Math.round((availableGb / capacityGb) * 100),
    health: inserted ? "Good · no bad blocks" : "Not detected",
    fileSystem: "exFAT",
    retentionDays,
  };
}

export function sdCardInfo(v: Vehicle): SdCardInfo {
  if (v.plate === "TN09DC4016") return buildSd(true, true, 128, 42.3, 14);
  if (v.status === "offline") return buildSd(true, false, 128, 96.4, 14);
  const rand = mulberry32(hashString(`${v.plate}-sd`));
  const capacity = rand() > 0.5 ? 128 : 256;
  const used = Math.round(capacity * (0.2 + rand() * 0.5) * 10) / 10;
  return buildSd(true, true, capacity, used, 10 + Math.round(rand() * 8));
}

export interface TripRow {
  id: string;
  start: string;
  end: string;
  from: string;
  to: string;
  distanceKm: number;
  duration: string;
  maxSpeed: number;
  durationMin: number;
}

export function tripRows(v: Vehicle): TripRow[] {
  if (v.status === "offline") return [];
  const rand = mulberry32(hashString(`${v.plate}-trips`));
  const rows: TripRow[] = [];
  let cursor = SIM_NOW_MS - 7.5 * 3_600_000;
  let from = v.location;
  for (let i = 0; i < 3; i++) {
    const startMs = cursor + Math.round(rand() * 40) * 60_000;
    const durationMin = 25 + Math.round(rand() * 70);
    const endMs = startMs + durationMin * 60_000;
    const to = LOCALITIES[Math.floor(rand() * LOCALITIES.length)].name;
    rows.push({
      id: `TR-${v.plate.slice(-4)}-${String(i + 1).padStart(2, "0")}`,
      start: fmtHm(new Date(startMs).toISOString()),
      end: fmtHm(new Date(endMs).toISOString()),
      from,
      to,
      distanceKm: Math.round(durationMin * 0.55 * 10) / 10,
      duration: formatMinutes(durationMin),
      durationMin,
      maxSpeed: 55 + Math.round(rand() * 25),
    });
    from = to;
    cursor = endMs + 40 * 60_000;
  }
  return rows;
}

export interface AlertRow {
  time: string;
  type: string;
  priority: AlarmPriority;
  location: string;
  status: "Open" | "Acknowledged";
}

const ALERT_TYPES: { type: string; priority: AlarmPriority }[] = [
  { type: "Overspeed", priority: "Medium" },
  { type: "Harsh Braking", priority: "High" },
  { type: "Idle > 15 min", priority: "Info" },
  { type: "Ignition ON", priority: "Info" },
  { type: "Geofence Entry", priority: "Info" },
];

export function alertRows(v: Vehicle): AlertRow[] {
  if (v.status === "offline") {
    return [{ time: fmtHm(v.lastSeen), type: "Device Offline", priority: "High", location: v.location, status: "Open" }];
  }
  const rand = mulberry32(hashString(`${v.plate}-alerts`));
  return Array.from({ length: 3 }, (_, i) => {
    const kind = ALERT_TYPES[Math.floor(rand() * ALERT_TYPES.length)];
    const t = SIM_NOW_MS - (i * 47 + Math.round(rand() * 20)) * 60_000;
    return {
      time: fmtHm(new Date(t).toISOString()),
      type: kind.type,
      priority: kind.priority,
      location: LOCALITIES[Math.floor(rand() * LOCALITIES.length)].name,
      status: kind.priority === "High" ? "Open" : "Acknowledged",
    };
  });
}

export interface MediaRow {
  id: string;
  channel: "CH1" | "CH2";
  start: string;
  duration: string;
  type: string;
  size: string;
}

export function mediaRows(v: Vehicle): MediaRow[] {
  const rand = mulberry32(hashString(`${v.plate}-media`));
  const types = ["Continuous", "Event · Harsh Braking", "Event · Overspeed", "Continuous"];
  return types.map((type, i) => ({
    id: `MF-${v.plate.slice(-4)}-${i + 1}`,
    channel: i % 2 === 0 ? "CH1" : "CH2",
    start: fmtHm(new Date(SIM_NOW_MS - (i + 1) * 30 * 60_000).toISOString()),
    duration: "05:00",
    type,
    size: `${280 + Math.round(rand() * 60)} MB`,
  }));
}

/** Simulated recent route (chronological, ends at the current position). */
export function trailPoints(v: Vehicle): [number, number][] {
  const rand = mulberry32(hashString(`${v.plate}-trail`));
  let lat = v.lat;
  let lng = v.lng;
  let heading = (v.heading + 180) % 360;
  const points: [number, number][] = [[lat, lng]];
  for (let i = 0; i < 14; i++) {
    heading = (heading + (rand() - 0.5) * 50 + 360) % 360;
    const step = 0.0022 + rand() * 0.0015;
    const rad = (heading * Math.PI) / 180;
    lat += Math.cos(rad) * step;
    lng += (Math.sin(rad) * step) / Math.cos((lat * Math.PI) / 180);
    points.push([lat, lng]);
  }
  return points.reverse();
}
