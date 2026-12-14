import type { AlarmEvent, MovementMetric, ReportDefinition, TrendPoint, TrendRange } from "@/types/fleet";
import { fmtHm } from "@/lib/format";
import { SIM_NOW_MS, hashString, mulberry32 } from "./vehicles";

/* Overview & notification feeds (simulated). Swap for alarm API / WebSocket events later. */

const demoEventTime = (minutesAgo: number) => new Date(SIM_NOW_MS - minutesAgo * 60_000).toISOString();
export const ALARM_EVENTS: AlarmEvent[] = [
  { id: "AL-DEMO-0901", plate: "TN07MN5678", type: "Harsh Braking", time: demoEventTime(16), location: "Tambaram", priority: "High" },
  { id: "AL-DEMO-0899", plate: "TN04GH3456", type: "Geofence Exit", time: demoEventTime(38), location: "Velachery", priority: "Medium" },
  { id: "AL-DEMO-0895", plate: "TN10AB1234", type: "Overspeed", time: demoEventTime(63), location: "OMR", priority: "Medium" },
  { id: "AL-DEMO-0890", plate: "TN09DC4016", type: "Ignition ON", time: demoEventTime(86), location: "Perungalathur", priority: "Info" },
];

export const TREND_RANGES: TrendRange[] = ["1H", "6H", "12H", "24H"];

const TREND_CONFIG: Record<TrendRange, { stepMinutes: number }> = {
  "1H": { stepMinutes: 5 },
  "6H": { stepMinutes: 30 },
  "12H": { stepMinutes: 60 },
  "24H": { stepMinutes: 120 },
};

const TREND_STEPS = 12;

/** Connectivity history that ends exactly on the live online / offline counts. */
export function buildConnectivityTrend(range: TrendRange, online: number, offline: number): TrendPoint[] {
  const { stepMinutes } = TREND_CONFIG[range];
  const rand = mulberry32(hashString(`trend-${range}`));
  const jitter = (amplitude: number) => Math.round((rand() - 0.5) * amplitude);
  const points: TrendPoint[] = [];
  for (let i = TREND_STEPS; i >= 0; i--) {
    const t = SIM_NOW_MS - i * stepMinutes * 60_000;
    const isNow = i === 0;
    points.push({
      time: fmtHm(new Date(t).toISOString()),
      online: isNow ? online : Math.max(0, online + jitter(8)),
      offline: isNow ? offline : Math.max(0, offline + jitter(8)),
    });
  }
  return points;
}

export const MOVEMENT_METRICS: MovementMetric[] = [
  { id: "mileage", label: "Total Mileage", value: 48750, unit: "km", change: 6.2, decimals: 0, series: [6900, 7100, 6650, 7300, 6980, 7420, 6400] },
  { id: "driving", label: "Driving Hours", value: 2842, unit: "h", change: 4.8, decimals: 0, series: [390, 418, 402, 415, 408, 412, 397] },
  { id: "parking", label: "Parking Duration", value: 3126, unit: "h", change: 2.1, decimals: 0, series: [440, 452, 468, 441, 455, 430, 440] },
];

export const REPORTS: ReportDefinition[] = [
  { id: "mileage", title: "Mileage Report", description: "Daily and cumulative distance and odometer readings per vehicle." },
  { id: "trip", title: "Trip Report", description: "Trip start and stop times, route segments, distance and duration." },
  { id: "alarm", title: "Alarm Report", description: "Alarm events by type, priority and acknowledgement state." },
  { id: "utilisation", title: "Utilisation Report", description: "Driving, parked and offline time shares across the fleet." },
];

export const DATE_RANGE_OPTIONS = ["Today", "Yesterday", "Last 7 Days", "Last 30 Days", "This Month"] as const;
