import type { Vehicle } from "@/types/fleet";
import { SIM_NOW_MS } from "@/data/vehicles";

/** Fixed durations for the named sample vehicles requested for the demo UI. */
const SAMPLE_OFFLINE_HOURS: Record<string, number> = {
  TN01AY4369: 27,
  TN01ZM2454: 5,
  TN05CW1992: 54,
  TN14DM2560: 8,
};

/** One compact status string shared by Live Fleet, Track and Video Monitoring. */
export function vehicleStatusDisplay(vehicle: Vehicle): string {
  if (vehicle.status !== "offline") {
    return vehicle.status.charAt(0).toUpperCase() + vehicle.status.slice(1);
  }

  const suppliedHours = SAMPLE_OFFLINE_HOURS[vehicle.plate];
  const lastSeenMs = Date.parse(vehicle.lastSeen);
  const elapsedHours = suppliedHours ?? (Number.isFinite(lastSeenMs) ? Math.max(1, Math.floor((SIM_NOW_MS - lastSeenMs) / 3_600_000)) : 1);
  const days = Math.floor(elapsedHours / 24);
  const hours = elapsedHours % 24;
  const parts: string[] = [];
  if (days) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  if (hours || !days) parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
  return `Offline for ${parts.join(" ")}`;
}
