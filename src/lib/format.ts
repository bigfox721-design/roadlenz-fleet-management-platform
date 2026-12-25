import { loadPreferences, localeForLanguage } from "@/context/PreferencesContext";

const upperMeridiem = (s: string) => s.replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
const dateLocaleSettings = () => {
  const preferences = loadPreferences();
  return { preferences, locale: localeForLanguage(preferences.language) };
};
const hour12For = (timeFormat: string) => timeFormat !== "24-hour";

/** Locale-aware numbers use the currently saved language preference. */
export const fmtInt = (n: number) => n.toLocaleString(dateLocaleSettings().locale, { maximumFractionDigits: 0 });

export const fmtDec = (n: number, digits = 1) => {
  const { locale } = dateLocaleSettings();
  return n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

function formattedDate(date: Date, dateFormat: string, locale: string, timeZone: string) {
  const options: Intl.DateTimeFormatOptions = dateFormat === "YYYY-MM-DD"
    ? { year: "numeric", month: "2-digit", day: "2-digit" }
    : dateFormat === "DD/MM/YYYY" || dateFormat === "MM/DD/YYYY"
      ? { year: "numeric", month: "2-digit", day: "2-digit" }
      : { year: "numeric", month: "short", day: "2-digit" };
  const parts = Object.fromEntries(new Intl.DateTimeFormat(locale, { ...options, timeZone }).formatToParts(date).map(part => [part.type, part.value]));
  if (dateFormat === "YYYY-MM-DD") return `${parts.year}-${parts.month}-${parts.day}`;
  if (dateFormat === "MM/DD/YYYY") return `${parts.month}/${parts.day}/${parts.year}`;
  if (dateFormat === "DD/MM/YYYY") return `${parts.day}/${parts.month}/${parts.year}`;
  return `${parts.day} ${parts.month} ${parts.year}`;
}
function formattedTime(date: Date, locale: string, timeZone: string, timeFormat: string, seconds = false) {
  return upperMeridiem(new Intl.DateTimeFormat(locale, { timeZone, hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" as const } : {}), hour12: hour12For(timeFormat) }).format(date));
}

export function fmtLocalTime(date: Date, seconds = false): string {
  const { preferences, locale } = dateLocaleSettings();
  return formattedTime(date, locale, preferences.timezone, preferences.timeFormat, seconds);
}

export function fmtLocalDate(date: Date): string {
  const { preferences, locale } = dateLocaleSettings();
  return formattedDate(date, preferences.dateFormat, locale, preferences.timezone);
}

/** Locale, timezone and date/time format aware timestamp. */
export function fmtDateTime(iso: string): string {
  const { preferences, locale } = dateLocaleSettings();
  const date = new Date(iso);
  return `${formattedDate(date, preferences.dateFormat, locale, preferences.timezone)}, ${formattedTime(date, locale, preferences.timezone, preferences.timeFormat)}`;
}

/** Locale and timezone aware time. */
export function fmtTime(iso: string): string {
  const { preferences, locale } = dateLocaleSettings();
  return formattedTime(new Date(iso), locale, preferences.timezone, preferences.timeFormat);
}

/** Locale and timezone aware chart time. */
export function fmtHm(iso: string): string {
  const { preferences, locale } = dateLocaleSettings();
  return formattedTime(new Date(iso), locale, preferences.timezone, preferences.timeFormat);
}

/** Locale and timezone aware clock timestamp. */
export function fmtClock(d: Date): string {
  const { preferences, locale } = dateLocaleSettings();
  return `${formattedDate(d, preferences.dateFormat, locale, preferences.timezone)}, ${formattedTime(d, locale, preferences.timezone, preferences.timeFormat, true)}`;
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
