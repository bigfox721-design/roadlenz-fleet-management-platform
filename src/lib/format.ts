const IST = "Asia/Kolkata";

const upperMeridiem = (s: string) => s.replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());

/** 1,234 (Indian grouping) */
export const fmtInt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 0 });

export const fmtDec = (n: number, digits = 1) =>
  n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "23 Nov 2026, 11:24 AM" */
export function fmtDateTime(iso: string): string {
  return upperMeridiem(
    new Date(iso).toLocaleString("en-GB", {
      timeZone: IST,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  );
}

/** "11:24 AM" */
export function fmtTime(iso: string): string {
  return upperMeridiem(
    new Date(iso).toLocaleString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: true })
  );
}

/** "11:24" (24h, for chart axes) */
export function fmtHm(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false });
}

/** "23 Nov 2026, 11:24:08 AM" */
export function fmtClock(d: Date): string {
  return upperMeridiem(
    d.toLocaleString("en-GB", {
      timeZone: IST,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
  );
}

export function fmtTimeAgo(iso: string, nowMs: number): string {
  const mins = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

export function compass(deg: number): string {
  const normalised = ((deg % 360) + 360) % 360;
  return COMPASS[Math.round(normalised / 22.5) % 16];
}

export const fmtPct = (part: number, total: number) => (total === 0 ? "0.0%" : `${((part / total) * 100).toFixed(1)}%`);
