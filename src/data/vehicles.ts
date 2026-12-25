import type { CompanyName, GsmSignal, Vehicle, VehicleStatus } from "@/types/fleet";

/*
 * SIMULATED GPS DATA
 * Every vehicle below is generated locally for demonstration. Replace `INITIAL_VEHICLES`
 * with a fetch from the telemetry API (or a WebSocket feed) without touching the UI.
 */

/** Reference time for the demo dataset (Asia/Kolkata). */
export const SIM_NOW_ISO = "2026-11-23T11:24:00+05:30";
export const SIM_NOW_MS = Date.parse(SIM_NOW_ISO);

export const CHENNAI_CENTER: [number, number] = [13.0827, 80.2707];
export const CHENNAI_ZOOM = 12;

export const COMPANIES: CompanyName[] = ["PRM", "PRM Travels", "RoadLenz HQ", "BigFox", "Unassigned"];

export interface Locality {
  name: string;
  lat: number;
  lng: number;
}

export const LOCALITIES: Locality[] = [
  { name: "Tambaram", lat: 12.9249, lng: 80.1 },
  { name: "Perungalathur", lat: 12.9042, lng: 80.0926 },
  { name: "Chromepet", lat: 12.9516, lng: 80.1462 },
  { name: "Pallavaram", lat: 12.9675, lng: 80.1491 },
  { name: "Guindy", lat: 13.0067, lng: 80.2206 },
  { name: "T. Nagar", lat: 13.0418, lng: 80.2341 },
  { name: "Anna Nagar", lat: 13.085, lng: 80.2101 },
  { name: "Velachery", lat: 12.9815, lng: 80.218 },
  { name: "OMR", lat: 12.901, lng: 80.2279 },
  { name: "Madhavaram", lat: 13.148, lng: 80.233 },
  { name: "Thiruvanmiyur", lat: 12.983, lng: 80.2594 },
];

export interface Geofence {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
}

export const GEOFENCES: Geofence[] = [
  { id: "gf-guindy", name: "RoadLenz HQ Depot · Guindy", lat: 13.0067, lng: 80.2206, radiusM: 900 },
  { id: "gf-tambaram", name: "Tambaram Service Hub", lat: 12.9249, lng: 80.1, radiusM: 1200 },
  { id: "gf-annanagar", name: "Anna Nagar Yard", lat: 13.085, lng: 80.2101, radiusM: 800 },
];

/** Small deterministic PRNG so the generated fleet is identical on every load. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface CompanyPlan {
  company: CompanyName;
  online: number;
  driving: number;
  parked: number;
  offline: number;
}

/** Company-wise status plan (totals: 32 / 28 / 36 / 20 / 10 = 126 vehicles). */
const COMPANY_PLAN: CompanyPlan[] = [
  { company: "PRM", online: 14, driving: 1, parked: 5, offline: 12 },
  { company: "PRM Travels", online: 12, driving: 1, parked: 4, offline: 11 },
  { company: "RoadLenz HQ", online: 11, driving: 1, parked: 3, offline: 21 },
  { company: "BigFox", online: 7, driving: 0, parked: 3, offline: 10 },
  { company: "Unassigned", online: 1, driving: 0, parked: 0, offline: 9 },
];

const VEHICLE_TYPES = ["Container Truck", "Tipper Truck", "Mini Truck", "Cargo Van", "Tanker", "Passenger Bus"];
const DRIVERS = ["R. Kumar", "S. Arun", "M. Selvam", "P. Raja", "K. Murugan", "D. Vignesh", "A. Suresh", "J. Prakash", "N. Ravi", "V. Karthik"];

interface SpecialVehicle {
  plate: string;
  company: CompanyName;
  status: VehicleStatus;
  location: string;
  lat: number;
  lng: number;
  overrides: Partial<Vehicle>;
}

/** Named vehicles from the reference designs. */
const SPECIAL_VEHICLES: SpecialVehicle[] = [
  {
    plate: "TN09DC4016",
    company: "PRM Travels",
    status: "online",
    location: "T. Nagar",
    lat: 13.0425,
    lng: 80.2338,
    overrides: {
      deviceNo: "BLR24091876",
      type: "Container Truck",
      driver: "S. Arun",
      speed: 42,
      heading: 87,
      ignition: true,
      satellites: 16,
      gsm: "Strong",
      odometer: 72452.6,
      fuel: 68,
      cameras: ["CH1", "CH2"],
      gpsTime: SIM_NOW_ISO,
      lastSeen: SIM_NOW_ISO,
    },
  },
  {
    plate: "TN07MN5678",
    company: "PRM",
    status: "driving",
    location: "Tambaram",
    lat: 12.9262,
    lng: 80.1015,
    overrides: { type: "Tipper Truck", speed: 58, heading: 212, ignition: true, satellites: 14, gsm: "Strong", gpsTime: SIM_NOW_ISO, lastSeen: SIM_NOW_ISO },
  },
  {
    plate: "TN04GH3456",
    company: "RoadLenz HQ",
    status: "online",
    location: "Velachery",
    lat: 12.9818,
    lng: 80.2196,
    overrides: { type: "Mini Truck", speed: 0, ignition: true, satellites: 12, gsm: "Good", gpsTime: SIM_NOW_ISO, lastSeen: SIM_NOW_ISO },
  },
  {
    plate: "TN10AB1234",
    company: "BigFox",
    status: "online",
    location: "OMR",
    lat: 12.9028,
    lng: 80.2265,
    overrides: { type: "Cargo Van", speed: 0, ignition: true, satellites: 13, gsm: "Good", gpsTime: SIM_NOW_ISO, lastSeen: SIM_NOW_ISO },
  },
];

const SAMPLE_PLATE_STATUSES: { plate: string; status: VehicleStatus }[] = [
  { plate: "TN01AY4369", status: "offline" },
  { plate: "TN01CK3292", status: "online" },
  { plate: "TN01ZM2454", status: "offline" },
  { plate: "TN02YV2274", status: "parked" },
  { plate: "TN05CW1992", status: "offline" },
  { plate: "TN05CY6098", status: "online" },
  { plate: "TN21WM4351", status: "online" },
  { plate: "TN09MK0673", status: "driving" },
  { plate: "TN14DM2560", status: "offline" },
  { plate: "TN13JR8449", status: "driving" },
];

function buildVehicles(): Vehicle[] {
  const rand = mulberry32(20261123);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];

  const slots: { company: CompanyName; status: VehicleStatus }[] = [];
  for (const plan of COMPANY_PLAN) {
    const add = (status: VehicleStatus, count: number) => {
      for (let i = 0; i < count; i++) slots.push({ company: plan.company, status });
    };
    add("online", plan.online);
    add("driving", plan.driving);
    add("parked", plan.parked);
    add("offline", plan.offline);
  }

  const plates: (string | null)[] = slots.map(() => null);
  for (const sp of SPECIAL_VEHICLES) {
    const idx = slots.findIndex((s, i) => plates[i] === null && s.company === sp.company && s.status === sp.status);
    if (idx >= 0) plates[idx] = sp.plate;
  }

  const used = new Set<string>([
    ...SPECIAL_VEHICLES.map((s) => s.plate),
    ...SAMPLE_PLATE_STATUSES.map((sample) => sample.plate),
  ]);
  const RTO = ["01", "02", "04", "05", "06", "07", "09", "10", "11", "12", "13", "14", "15", "16", "18", "19", "20", "21", "22"];
  const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const letter = () => LETTERS[Math.floor(rand() * LETTERS.length)];

  for (let i = 0; i < plates.length; i++) {
    if (plates[i]) continue;
    let plate = "";
    do {
      plate = `TN${pick(RTO)}${letter()}${letter()}${String(Math.floor(rand() * 10000)).padStart(4, "0")}`;
    } while (used.has(plate));
    used.add(plate);
    plates[i] = plate;
  }

  // Stable named sample registrations for the three vehicle-list demos.
  // Keep each slot's original status, company and coordinates unchanged.
  const sampleSlots = new Set<number>();
  for (const sample of SAMPLE_PLATE_STATUSES) {
    const slotIndex = slots.findIndex((slot, i) =>
      slot.status === sample.status &&
      !sampleSlots.has(i) &&
      !SPECIAL_VEHICLES.some((special) => special.plate === plates[i])
    );
    if (slotIndex >= 0) {
      plates[slotIndex] = sample.plate;
      sampleSlots.add(slotIndex);
    }
  }

  return slots.map((slot, i) => {
    const plate = plates[i] as string;
    const special = SPECIAL_VEHICLES.find((s) => s.plate === plate);
    const loc = LOCALITIES[i % LOCALITIES.length];
    const isOffline = slot.status === "offline";
    const isMoving = slot.status === "driving";
    const ageMs = isOffline ? (3 + rand() * 70) * 3_600_000 : rand() * 90_000;
    const gpsIso = new Date(SIM_NOW_MS - ageMs).toISOString();

    const base: Vehicle = {
      plate,
      deviceNo: `BLR24${String(Math.floor(rand() * 1_000_000)).padStart(6, "0")}`,
      company: slot.company,
      type: pick(VEHICLE_TYPES),
      driver: pick(DRIVERS),
      status: slot.status,
      lat: loc.lat + (rand() - 0.5) * 0.05,
      lng: loc.lng + (rand() - 0.5) * 0.05,
      location: loc.name,
      speed: isMoving ? 25 + Math.round(rand() * 45) : 0,
      heading: Math.round(rand() * 359),
      ignition: slot.status === "driving" || slot.status === "online",
      satellites: isOffline ? 0 : 7 + Math.round(rand() * 10),
      gsm: isOffline ? "None" : pick<GsmSignal>(["Strong", "Good", "Good", "Weak"]),
      odometer: Math.round((18000 + rand() * 95000) * 10) / 10,
      fuel: 12 + Math.round(rand() * 80),
      cameras: ["CH1", "CH2"],
      gpsTime: gpsIso,
      lastSeen: gpsIso,
    };

    if (!special) return base;
    return {
      ...base,
      lat: special.lat,
      lng: special.lng,
      location: special.location,
      company: special.company,
      status: special.status,
      ...special.overrides,
    };
  });
}

/** The shared fleet dataset used by every page. */
export const INITIAL_VEHICLES: Vehicle[] = buildVehicles();
