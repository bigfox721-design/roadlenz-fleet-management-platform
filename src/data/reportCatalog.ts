import {
  Activity,
  Bus,
  Camera,
  ClipboardList,
  Fuel,
  MapPinned,
  type LucideIcon,
} from "lucide-react";

export type ReportCategoryId = "gps" | "dashcam" | "safety" | "admin" | "fuel" | "school";
export type ReportType = "Operational" | "Events" | "Compliance" | "System";

export interface ReportCategory {
  id: ReportCategoryId;
  label: string;
  icon: LucideIcon;
  accent: string;
}

export interface ReportCatalogItem {
  id: string;
  title: string;
  category: ReportCategoryId;
  description: string;
  keywords: string[];
  type: ReportType;
  aliases?: string[];
  sourceConnected: boolean;
}

export const REPORT_CATEGORIES: ReportCategory[] = [
  { id: "gps", label: "GPS & Trips", icon: MapPinned, accent: "text-blue-600 bg-blue-50" },
  { id: "dashcam", label: "Dashcam & MDVR", icon: Camera, accent: "text-violet-600 bg-violet-50" },
  { id: "safety", label: "AI & Safety", icon: Activity, accent: "text-orange-600 bg-orange-50" },
  { id: "admin", label: "Administration", icon: ClipboardList, accent: "text-slate-600 bg-slate-100" },
  { id: "fuel", label: "Fuel Monitoring", icon: Fuel, accent: "text-emerald-600 bg-emerald-50" },
  { id: "school", label: "School Bus", icon: Bus, accent: "text-cyan-700 bg-cyan-50" },
];

const rows: Array<[string, string, ReportCategoryId, string, ReportType, string[]]> = [
  ["trip-summary", "Trip Summary", "gps", "Trip start and end, route, distance, duration and stop details.", "Operational", ["trip report", "journey"]],
  ["gps-distance", "Mileage Report", "gps", "Mileage and odometer distance computed from historical GPS observations.", "Operational", ["gps distance report", "odometer", "distance"]],
  ["gps-data", "GPS Data Report", "gps", "Historical GPS observations including time, position, speed and device quality.", "System", ["location history", "coordinates", "gps points"]],
  ["ignition-idle", "Ignition & Idle Report", "gps", "Ignition-on periods without vehicle movement.", "Operational", ["idle", "ignition"]],
  ["stop-report", "Stop Report", "gps", "Stops with arrival, departure, dwell time and location.", "Operational", ["stoppage", "dwell"]],
  ["daily-activity", "Daily Vehicle Activity", "gps", "Daily driving, parked, idle and offline activity timeline.", "Operational", ["vehicle activity", "daily"]],
  ["gps-gaps", "GPS Gap Report", "gps", "Intervals where expected location observations were not received.", "System", ["gps observation gaps", "gps interruption", "telemetry gap"]],
  ["session-detail", "Online & Offline Report", "gps", "Device connectivity sessions with start and end times.", "System", ["online and offline session detail", "connectivity", "session"]],
  ["online-rate", "Fleet Online Rate", "gps", "Fleet connectivity rate over the selected reporting period.", "Operational", ["availability", "uptime"]],
  ["duty-compliance", "Duty Online Compliance", "gps", "Vehicle availability against configured duty windows.", "Compliance", ["duty", "compliance"]],
  ["geofence", "Geofence Entry & Exit", "gps", "Vehicle arrival and departure events at configured geofences.", "Events", ["geofence", "boundary"]],
  ["overspeed", "Overspeed Report", "gps", "Speed limit violations with time, location and measured speed.", "Events", ["speeding", "speed"]],
  ["harsh-braking", "Harsh Braking Report", "gps", "Hard-braking events with location and vehicle context.", "Events", ["braking", "driver behaviour"]],
  ["gps-alarm", "Alarm Report", "gps", "GPS and vehicle alarm events by type and severity.", "Events", ["gps alarm report", "alerts"]],
  ["utilisation", "Utilisation Report", "gps", "Driving, parked and offline time shares across the fleet.", "Operational", ["fleet utilisation", "existing report"]],

  ["media-files", "Media Files Report", "dashcam", "Media file inventory returned by the connected MDVR service.", "System", ["recordings", "video files"]],
  ["channel-status", "Camera & Channel Status", "dashcam", "Configured camera channels and their reported device status.", "System", ["camera status", "video"]],
  ["inspection-history", "Camera & Channel Inspection History", "dashcam", "Recorded inspection and channel health history.", "System", ["camera inspection history", "inspection", "camera health"]],
  ["storage-health", "MDVR Storage Health", "dashcam", "Storage capacity, health and retention information reported by MDVR.", "System", ["sd card", "storage"]],
  ["video-alarm-detail", "Video & Storage Alarm Detail", "dashcam", "Detailed video and recording-storage alarm events.", "Events", ["mdvr alarm", "storage alarm"]],
  ["video-alarm-summary", "Video & Storage Alarm Summary", "dashcam", "Summary of video and storage alarms by fleet, vehicle and type.", "Events", ["alarm summary"]],
  ["export-history", "Playback Export History", "dashcam", "Playback clips requested and exported by users.", "System", ["video export", "clip"]],
  ["snapshot-register", "Snapshot Register", "dashcam", "Snapshots captured from connected vehicle cameras.", "System", ["still image", "snapshot"]],

  ["active-safety", "Active Safety Event Detail", "safety", "ADAS and driver-monitoring events with evidence references.", "Events", ["adas", "dms"]],
  ["safety-sla", "Safety Handling & SLA", "safety", "Event acknowledgement, assignment and resolution performance.", "Compliance", ["response", "sla"]],
  ["evidence-health", "Safety Evidence Health", "safety", "Availability and integrity of event evidence media.", "System", ["evidence", "health"]],
  ["risk-history", "Safety Risk History", "safety", "Historical safety risk indicators based on source event records.", "Operational", ["risk", "safety score"]],
  ["risk-portraits", "Risk Portraits", "safety", "Driver and vehicle risk summaries from connected safety analytics.", "Operational", ["driver risk", "risk profile"]],
  ["tpms", "TPMS Safety Report", "safety", "Tyre pressure and temperature alerts from supported TPMS devices.", "Events", ["tyre", "tire pressure"]],
  ["blind-spot", "Blind Spot Safety Report", "safety", "Blind-spot detection events from supported camera systems.", "Events", ["bsd", "blindspot"]],

  ["vehicle-inventory", "Vehicle Inventory", "admin", "Vehicle register with assigned device and configuration details.", "System", ["fleet register", "device"]],
  ["device-inspection", "Device Inspection History", "admin", "Device inspections and service outcomes recorded by administrators.", "System", ["inspection", "maintenance"]],
  ["device-monitoring", "3-Day Device Monitoring", "admin", "Recent device connectivity and reporting health for a rolling three-day window.", "System", ["monitor", "device health"]],
  ["maintenance", "Maintenance Register", "admin", "Scheduled and completed maintenance records.", "Operational", ["service", "work order"]],
  ["user-actions", "User Action Log", "admin", "Auditable user actions recorded by the application.", "Compliance", ["audit", "activity log"]],
  ["revenue-summary", "Subscription Revenue Summary", "admin", "Subscription revenue totals from the billing system.", "Operational", ["billing", "revenue"]],
  ["subscription-register", "Subscription Register", "admin", "Customer subscription plans and current status.", "System", ["plans", "subscription"]],

  ["fuel-ledger", "Fuel Expense Ledger", "fuel", "Fuel transactions and expenses from the connected fuel or finance source.", "Operational", ["fuel spend", "transactions"]],

  ["school-route-summary", "School Route Summary", "school", "Completed school routes and run performance.", "Operational", ["school transport", "route"]],
  ["school-route-exceptions", "School Route Exceptions", "school", "Route deviations, late arrivals and exception events.", "Events", ["school exceptions", "deviation"]],
  ["school-daily-run", "School Vehicle Daily Run Sheet", "school", "Daily run and attendance sheet from the school transport platform.", "Operational", ["school run", "attendance"]],
];

/**
 * This build has no reports API, historical telemetry store, billing database,
 * file service, or export worker. Keep the catalog visible but never imply that
 * those integrations exist.
 */
const REPORT_ALIASES: Record<string, string[]> = {
  "trip-summary": ["Trip Report"],
  "gps-distance": ["GPS Distance Report"],
  "ignition-idle": ["Ignition Idle Report"],
  "gps-gaps": ["GPS Observation Gaps"],
  "session-detail": ["Online & Offline Session Detail"],
  "gps-alarm": ["GPS Alarm Report"],
  "inspection-history": ["Camera Inspection History"],
  "video-alarm-detail": ["Video Alarm Report"],
  "active-safety": ["Safety Event Report"],
  "safety-sla": ["Safety Handling Report"],
  "evidence-health": ["Safety Evidence Report"],
  tpms: ["TPMS Report"],
  "blind-spot": ["Blind Spot Report"],
  "device-inspection": ["Device Inspection"],
  "device-monitoring": ["Device Monitoring"],
  "user-actions": ["User Activity Log"],
  "revenue-summary": ["Subscription Revenue Report"],
};

export const REPORT_CATALOG: ReportCatalogItem[] = rows.map(([id, title, category, description, type, keywords]) => ({
  id,
  title,
  category,
  description,
  type,
  keywords,
  aliases: REPORT_ALIASES[id],
  sourceConnected: false,
}));

export const CATEGORY_COUNTS = Object.fromEntries(
  REPORT_CATEGORIES.map((category) => [category.id, REPORT_CATALOG.filter((r) => r.category === category.id).length]),
) as Record<ReportCategoryId, number>;

export const REPORT_TYPE_OPTIONS: ReportType[] = ["Operational", "Events", "Compliance", "System"];

export const REPORTS_MODULE_LIMITATIONS = [
  "No authenticated reports API or historical GPS query is configured in this build.",
  "PDF and Excel generation, report storage, scheduling, sharing and archive services are not connected.",
] as const;

export function categoryFor(id: ReportCategoryId): ReportCategory {
  return REPORT_CATEGORIES.find((c) => c.id === id)!;
}
