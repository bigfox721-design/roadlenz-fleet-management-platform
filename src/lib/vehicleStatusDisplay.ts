import type { Vehicle } from "@/types/fleet";

const MINUTE_MS = 60_000;

function unit(value: number): string {
  return `${value} days`;
}

/** Shared, timestamp-based offline duration used in Live Fleet, Track and Video Monitoring. */
export function vehicleStatusDisplay(vehicle: Vehicle): string {
  if (vehicle.status === "online") return "Online";
  if (vehicle.status === "driving") return "Driving";
  if (vehicle.status === "parked") return "Parked";
  if (vehicle.status !== "offline") {
    return vehicle.status.charAt(0).toUpperCase() + vehicle.status.slice(1);
  }

  const lastSeenMs = Date.parse(vehicle.lastSeen);
  const elapsedMs = Number.isFinite(lastSeenMs) ? Math.max(0, Date.now() - lastSeenMs) : 0;
  const totalMinutes = Math.floor(elapsedMs / MINUTE_MS);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  return `Offline for ${unit(days)} ${hours} hours ${minutes} minutes`;
}
