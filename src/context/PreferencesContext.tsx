import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { localizeApplicationDocument } from "@/i18n/localizeDocument";

export const PREFERENCES_STORAGE_KEY = "roadlenz-demo-preferences-v1";
export const preferenceDefaults = {
  theme: "System",
  language: "English (India)",
  timezone: "Asia/Kolkata",
  dateFormat: "DD MMM YYYY",
  timeFormat: "12-hour",
  emailAlerts: true,
  inAppAlerts: true,
  criticalOnly: false,
  showFleetSummary: true,
  showRecentActivity: true,
  compactDashboard: false,
} as const;
export type Preferences = {
  theme: "System" | "Light" | "Dark";
  language: "English (India)" | "English (United Kingdom)" | "English (United States)" | "தமிழ்";
  timezone: "Asia/Kolkata" | "UTC" | "Asia/Dubai" | "Europe/London" | "America/New_York";
  dateFormat: "DD MMM YYYY" | "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
  timeFormat: "12-hour" | "24-hour";
  emailAlerts: boolean;
  inAppAlerts: boolean;
  criticalOnly: boolean;
  showFleetSummary: boolean;
  showRecentActivity: boolean;
  compactDashboard: boolean;
};
export type PreferenceKey = keyof Preferences;

const validValues: Record<string, unknown[]> = {
  theme: ["System", "Light", "Dark"],
  language: ["English (India)", "English (United Kingdom)", "English (United States)", "தமிழ்"],
  timezone: ["Asia/Kolkata", "UTC", "Asia/Dubai", "Europe/London", "America/New_York"],
  dateFormat: ["DD MMM YYYY", "DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"],
  timeFormat: ["12-hour", "24-hour"],
};

function sanitizePreferences(value: unknown): Preferences {
  const result = { ...preferenceDefaults };
  if (!value || typeof value !== "object") return result;
  for (const key of Object.keys(result) as PreferenceKey[]) {
    const candidate = (value as Record<string, unknown>)[key];
    if (key in validValues) {
      if (validValues[key].includes(candidate)) Object.assign(result, { [key]: candidate });
    } else if (typeof candidate === "boolean") Object.assign(result, { [key]: candidate });
  }
  return result;
}

export function loadPreferences(): Preferences {
  try {
    return sanitizePreferences(JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "null"));
  } catch {
    return { ...preferenceDefaults };
  }
}

export function localeForLanguage(language: Preferences["language"]): string {
  return language === "English (United Kingdom)" ? "en-GB" : language === "English (United States)" ? "en-US" : language === "தமிழ்" ? "ta-IN" : "en-IN";
}

export interface PreferencesContextValue {
  preferences: Preferences;
  updatePreference: <K extends PreferenceKey>(key: K, value: Preferences[K]) => void;
  savePreferences: () => boolean;
  resetPreferences: () => void;
}
const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function applyTheme(theme: Preferences["theme"]) {
  const root = document.documentElement;
  const resolved = theme === "System" ? (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme.toLowerCase();
  root.dataset.roadlenzTheme = resolved;
  root.style.colorScheme = resolved;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => {
    const loaded = loadPreferences();
    if (typeof document !== "undefined" && typeof window !== "undefined") applyTheme(loaded.theme);
    return loaded;
  });

  useEffect(() => localizeApplicationDocument(preferences.language), [preferences.language]);

  useEffect(() => {
    applyTheme(preferences.theme);
    if (preferences.theme !== "System" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => applyTheme("System");
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, [preferences.theme]);

  useEffect(() => {
    const syncFromStorage = (event: StorageEvent) => {
      if (event.key !== PREFERENCES_STORAGE_KEY) return;
      try { setPreferences(sanitizePreferences(event.newValue ? JSON.parse(event.newValue) : null)); } catch { setPreferences({ ...preferenceDefaults }); }
    };
    window.addEventListener("storage", syncFromStorage);
    return () => window.removeEventListener("storage", syncFromStorage);
  }, []);

  const updatePreference = useCallback(<K extends PreferenceKey>(key: K, value: Preferences[K]) => {
    setPreferences(current => {
      const next = { ...current, [key]: value };
      try { localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next)); } catch { /* Browser storage may be restricted. */ }
      return next;
    });
  }, []);
  const savePreferences = useCallback(() => {
    try { localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences)); return true; } catch { return false; }
  }, [preferences]);
  const resetPreferences = useCallback(() => {
    setPreferences({ ...preferenceDefaults });
    try { localStorage.removeItem(PREFERENCES_STORAGE_KEY); } catch { /* Browser storage may be restricted. */ }
  }, []);
  const value = useMemo(() => ({ preferences, updatePreference, savePreferences, resetPreferences }), [preferences, updatePreference, savePreferences, resetPreferences]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("usePreferences must be used inside PreferencesProvider");
  return value;
}
