import type { Vehicle } from "@/types/fleet";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function addCalendarMonths(timestamp: number, months: number): number {
  const date = new Date(timestamp);
  const originalDay = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDayOfTargetMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth));
  return date.getTime();
}

function unit(value: number, singular: string): string {
  return `${value} ${value === 1 ? singular : `${singular}s`}`;
}

/** Shared, timestamp-based offline duration used in Live Fleet, Track and Video Monitoring. */
export function vehicleStatusDisplay(vehicle: Vehicle): string {
  if (vehicle.status !== "offline") {
    return vehicle.status.charAt(0).toUpperCase() + vehicle.status.slice(1);
  }

  const lastSeenMs = Date.parse(vehicle.lastSeen);
  const nowMs = Date.now();
  let months = 0;
  let days = 0;
  let hours = 0;
  let minutes = 0;

  if (Number.isFinite(lastSeenMs) && lastSeenMs < nowMs) {
    const now = new Date(nowMs);
    const lastSeen = new Date(lastSeenMs);
    months = Math.max(0, (now.getUTCFullYear() - lastSeen.getUTCFullYear()) * 12 + now.getUTCMonth() - lastSeen.getUTCMonth());
    let monthAnchor = addCalendarMonths(lastSeenMs, months);
    if (monthAnchor > nowMs) {
      months -= 1;
      monthAnchor = addCalendarMonths(lastSeenMs, months);
    }

    let remainder = nowMs - monthAnchor;
    days = Math.floor(remainder / DAY_MS);
    remainder -= days * DAY_MS;
    hours = Math.floor(remainder / HOUR_MS);
    remainder -= hours * HOUR_MS;
    minutes = Math.floor(remainder / MINUTE_MS);
  }

  return `Offline for ${unit(months, "month")} ${unit(days, "day")} ${unit(hours, "hour")} ${unit(minutes, "minute")}`;
}
