import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { jsPDF } from "jspdf";
import { Activity, BarChart3, Bell, Bus, CalendarDays, Camera, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, Eye, FileBarChart2, Filter, Fuel, Gauge, MapPinned, Search, ShieldCheck, Star, Trash2, Users, Wrench, X, Pencil, Play, Save, RefreshCw, type LucideIcon } from "lucide-react";
import { DEMO_REPORT_RECORDS, DEMO_REPORT_VEHICLES, createDemoReportRecords } from "@/data/reportDemo";
import { SIM_NOW_MS } from "@/data/vehicles";
import { cn } from "@/utils/cn";
import { BackButton } from "@/components/common/BackButton";
import { fmtDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";

type CategoryId = "gps" | "driving" | "alarms" | "video" | "ai" | "fuel" | "passenger" | "school" | "device";
type ReportKind = "trip" | "distance" | "event" | "driving" | "video" | "safety" | "fuel" | "passenger" | "school" | "device";
type TabId = "all" | "mine" | "scheduled" | "favourites";
type ExportFormat = "CSV" | "XLSX" | "PDF";
type Report = { id: string; name: string; category: CategoryId; description: string; kind: ReportKind; source?: string };
type RowSet = { headers: string[]; rows: string[][] };
type ReportFilters = { severity: string; threshold: number; startTime: string; endTime: string; channel: string; station: string; minimumDistance: number; minimumPassengerCount: number; recordStatus: string };
const DEFAULT_REPORT_FILTERS: ReportFilters = { severity: "All severities", threshold: 80, startTime: "00:00", endTime: "23:59", channel: "All channels", station: "All stations", minimumDistance: 0, minimumPassengerCount: 0, recordStatus: "All statuses" };
type GeneratedReport = { id: string; reportId: string; reportName: string; vehicles: string[]; start: string; end: string; created: string; format: ExportFormat; rows: number; scope: string; filters: ReportFilters };
type Schedule = { id: string; reportId: string; vehicles: string[]; start: string; end: string; cadence: "Daily" | "Weekly" | "Monthly"; format: ExportFormat; enabled: boolean; updated: string };
type PreviewState = { report: Report; vehicles: string[]; start: string; end: string; generatedAt: string; filters: ReportFilters };
type ScheduleDraft = Omit<Schedule, "updated">;

const CATEGORIES: { id: CategoryId; name: string }[] = [
  { id: "gps", name: "GPS & Trips" },
  { id: "driving", name: "Driving Behaviour" },
  { id: "alarms", name: "Alarms & Events" },
  { id: "video", name: "Video Telematics & MDVR" },
  { id: "ai", name: "AI Safety & ADAS" },
  { id: "fuel", name: "Fuel Monitoring" },
  { id: "passenger", name: "Passenger Monitoring" },
  { id: "school", name: "School Transportation" },
  { id: "device", name: "Device, Maintenance & Administration" },
];

const CATEGORY_VISUALS: Record<CategoryId, { icon: LucideIcon; description: string; accent: string }> = {
  gps: { icon: MapPinned, description: "Track journeys, distance and trip details with comprehensive GPS reports.", accent: "from-blue-400/20 to-sky-300/5" }, driving: { icon: Gauge, description: "Understand driving patterns, events and safety performance across your fleet.", accent: "from-cyan-400/20 to-blue-300/5" }, alarms: { icon: Bell, description: "Review alarms and events with clear vehicle, priority and response details.", accent: "from-rose-400/20 to-orange-300/5" }, video: { icon: Camera, description: "Monitor camera, MDVR and recording availability across your vehicles.", accent: "from-violet-400/20 to-blue-300/5" }, ai: { icon: ShieldCheck, description: "Explore driver safety, ADAS events and risk indicators.", accent: "from-amber-300/20 to-orange-300/5" }, fuel: { icon: Fuel, description: "Track fuel use, refuelling activity and vehicle expenses.", accent: "from-emerald-400/20 to-cyan-300/5" }, passenger: { icon: Users, description: "Review passenger counts, boarding activity and route performance.", accent: "from-teal-300/20 to-sky-300/5" }, school: { icon: Bus, description: "Monitor school routes, attendance and transport exceptions.", accent: "from-yellow-300/20 to-blue-300/5" }, device: { icon: Wrench, description: "Review device health, inspections, maintenance and administration records.", accent: "from-slate-300/20 to-blue-300/5" },
};
const REPORTS: Report[] = [
  { id: "trip-summary", name: "Trip Summary", category: "gps", description: "Movement segments, distance and duration summary.", kind: "trip", source: "trip-summary" },
  { id: "detailed-trip", name: "Detailed Trip Report", category: "gps", description: "Trip start and stop times, routes, distance and duration.", kind: "trip", source: "legacy-trip" },
  { id: "gps-distance", name: "GPS Distance Report", category: "gps", description: "Distance travelled and GPS mileage for the selected period.", kind: "distance" },
  { id: "daily-mileage", name: "Daily Mileage Report", category: "gps", description: "Daily and cumulative odometer readings by vehicle.", kind: "distance", source: "legacy-mileage" },
  { id: "monthly-mileage", name: "Monthly Mileage Report", category: "gps", description: "Monthly mileage totals and daily distance breakdown.", kind: "distance", source: "legacy-mileage" },
  { id: "ignition-idle", name: "Ignition & Idle Report", category: "gps", description: "Ignition-on idle intervals, duration and estimated fuel use.", kind: "event" },
  { id: "stop-report", name: "Stop Report", category: "gps", description: "Stop locations, arrival and departure times and duration.", kind: "event" },
  { id: "daily-activity", name: "Daily Vehicle Activity", category: "gps", description: "Daily vehicle activity summary and trip statistics.", kind: "distance" },
  { id: "gps-gaps", name: "GPS Observation Gaps", category: "gps", description: "Periods where GPS observations were not received.", kind: "event" },
  { id: "online-sessions", name: "Online/Offline Session Detail", category: "gps", description: "Device connectivity sessions and offline intervals.", kind: "event" },
  { id: "online-rate", name: "Fleet Online Rate", category: "gps", description: "Online time compared with fleet duty windows.", kind: "distance", source: "online-rate" },
  { id: "geofence", name: "Geofence Entry/Exit Report", category: "gps", description: "Vehicle entries and exits at configured locations.", kind: "event" },

  { id: "overspeed", name: "Overspeed Report", category: "driving", description: "Speeding events, speed limits and event locations.", kind: "driving" },
  { id: "harsh-braking", name: "Harsh Braking Report", category: "driving", description: "Harsh braking events and deceleration severity.", kind: "driving" },
  { id: "harsh-acceleration", name: "Harsh Acceleration Report", category: "driving", description: "Rapid acceleration events by vehicle and driver.", kind: "driving", source: "driver-behaviour" },
  { id: "harsh-cornering", name: "Harsh Cornering Report", category: "driving", description: "Cornering events and associated risk indicators.", kind: "driving", source: "driver-behaviour" },
  { id: "driver-behaviour-summary", name: "Driver Behaviour Summary", category: "driving", description: "Driver behaviour indicators and coaching summary.", kind: "driving", source: "driver-behaviour" },
  { id: "daily-driving-behaviour", name: "Daily Driving Behaviour", category: "driving", description: "Daily driver event counts and severity overview.", kind: "driving", source: "safety-history" },
  { id: "monthly-driving-behaviour", name: "Monthly Driving Behaviour", category: "driving", description: "Monthly driver behaviour trends and risk profile.", kind: "driving", source: "risk-portrait" },
  { id: "driver-safety-score", name: "Driver Safety Score", category: "driving", description: "Driver safety score and primary contributing indicators.", kind: "driving", source: "risk-portrait" },

  { id: "alarm-summary", name: "Alarm Summary", category: "alarms", description: "Alarm totals grouped by type, priority and vehicle.", kind: "event", source: "legacy-alarm" },
  { id: "alarm-detail", name: "Alarm Detail", category: "alarms", description: "Detailed alarm events with timestamps and acknowledgement.", kind: "event", source: "gps-alarm" },
  { id: "gps-alarm", name: "GPS Alarm Report", category: "alarms", description: "GPS and vehicle alarm events in the selected period.", kind: "event", source: "gps-alarm" },
  { id: "overspeed-events", name: "Overspeed Events", category: "alarms", description: "Overspeed event details and threshold comparisons.", kind: "event", source: "overspeed" },
  { id: "harsh-driving-events", name: "Harsh Driving Events", category: "alarms", description: "Harsh driving events by type, driver and severity.", kind: "event", source: "safety-history" },
  { id: "ignition-events", name: "Ignition Events", category: "alarms", description: "Ignition on/off events with location and event time.", kind: "event", source: "ignition-idle" },
  { id: "geofence-alerts", name: "Geofence Alerts", category: "alarms", description: "Geofence entry, exit and dwell alerts.", kind: "event", source: "geofence" },
  { id: "device-fault-alerts", name: "Device Fault Alerts", category: "alarms", description: "Device faults and monitoring alerts for review.", kind: "event", source: "device-monitoring" },
  { id: "sos-events", name: "SOS & Emergency Events", category: "alarms", description: "Emergency alert events, response status and location.", kind: "event" },

  { id: "media-files", name: "Media Files Report", category: "video", description: "Indexed media files by vehicle, channel and recording date.", kind: "video" },
  { id: "video-event", name: "Video Event Report", category: "video", description: "Video clips associated with safety and vehicle events.", kind: "video", source: "safety-history" },
  { id: "video-alarm-summary", name: "Video Alarm Summary", category: "video", description: "Video alarms grouped by event type and camera channel.", kind: "video", source: "gps-alarm" },
  { id: "video-alarm-detail", name: "Video Alarm Detail", category: "video", description: "Detailed video alarm timestamps and evidence references.", kind: "video", source: "gps-alarm" },
  { id: "camera-status", name: "Camera & Channel Status", category: "video", description: "Installed camera channels and inspection status.", kind: "video" },
  { id: "mdvr-recording", name: "MDVR Recording Status", category: "video", description: "Recording availability and last indexed clip by channel.", kind: "video", source: "recording-availability" },
  { id: "storage-health", name: "Storage & Disk Health", category: "video", description: "Storage utilisation and device recording health.", kind: "video", source: "device-monitoring" },
  { id: "video-evidence", name: "Video Evidence Register", category: "video", description: "Evidence file register with channel and availability details.", kind: "video", source: "media-files" },

  { id: "adas-summary", name: "ADAS Event Summary", category: "ai", description: "ADAS events grouped by type, vehicle and risk level.", kind: "safety", source: "driver-behaviour" },
  { id: "adas-detail", name: "ADAS Event Detail", category: "ai", description: "Detailed ADAS event records with time and location.", kind: "safety", source: "safety-history" },
  { id: "driver-distraction", name: "Driver Distraction Report", category: "ai", description: "Driver distraction alerts and review status.", kind: "safety", source: "blind-spot" },
  { id: "driver-fatigue", name: "Driver Fatigue Report", category: "ai", description: "Fatigue indicators and associated driver events.", kind: "safety", source: "driver-behaviour" },
  { id: "safety-history", name: "Safety Risk History", category: "ai", description: "Safety events and risk history by vehicle.", kind: "safety" },

  { id: "fuel-consumption", name: "Fuel Consumption Report", category: "fuel", description: "Fuel use and estimated economy by vehicle and period.", kind: "fuel", source: "fuel-ledger" },
  { id: "daily-fuel", name: "Daily Fuel Report", category: "fuel", description: "Daily refuelling quantities, expenses and locations.", kind: "fuel", source: "fuel-ledger" },
  { id: "monthly-fuel", name: "Monthly Fuel Report", category: "fuel", description: "Monthly fuel quantities, expenses and vehicle totals.", kind: "fuel", source: "fuel-ledger" },
  { id: "abnormal-fuel-change", name: "Abnormal Fuel Change Report", category: "fuel", description: "Unusual fuel-level changes for review.", kind: "fuel", source: "fuel-ledger" },
  { id: "fuel-ledger", name: "Fuel Expense Ledger", category: "fuel", description: "Refuelling transactions, quantity and sample expenses.", kind: "fuel" },

  { id: "passenger-flow-summary", name: "Passenger Flow Summary", category: "passenger", description: "Passenger boarding and alighting totals by route.", kind: "passenger" },
  { id: "passenger-flow-detail", name: "Passenger Flow Detail", category: "passenger", description: "Passenger flow events with vehicle and stop details.", kind: "passenger" },
  { id: "passenger-identification", name: "Passenger Identification Report", category: "passenger", description: "Sample passenger identification events and review status.", kind: "passenger" },
  { id: "passenger-count-summary", name: "Passenger Count Summary", category: "passenger", description: "Passenger count totals across selected routes.", kind: "passenger" },
  { id: "people-counting", name: "People Counting Report", category: "passenger", description: "People-counting observations by time and location.", kind: "passenger" },

  { id: "school-summary", name: "School Route Summary", category: "school", description: "School route completion and stop totals.", kind: "school" },
  { id: "school-attendance-exceptions", name: "Student Attendance & Route Exceptions", category: "school", description: "Student attendance records and route exceptions.", kind: "school", source: "attendance" },

  { id: "vehicle-inventory", name: "Vehicle & Device Inventory", category: "device", description: "Registered vehicles, installed devices and camera channels.", kind: "device" },
  { id: "device-inspection-monitoring", name: "Device Inspection & Monitoring", category: "device", description: "Device inspection history and heartbeat monitoring.", kind: "device", source: "device-inspection" },
  { id: "maintenance-register", name: "Vehicle Maintenance Register", category: "device", description: "Maintenance tasks, due dates and sample workshop records.", kind: "device" },
  { id: "user-action-log", name: "User Action Log", category: "device", description: "Sample user actions with timestamps and results.", kind: "device" },
];

const DATE_OPTIONS = ["Today", "Yesterday", "Last 7 Days", "Last 30 Days", "This Month", "Previous Month", "Custom Date Range"] as const;
const STORAGE = { generated: "roadlenz.reports.generated.v2", schedules: "roadlenz.reports.schedules.v2", favourites: "roadlenz.reports.favourites.v2" };

function readStored<T>(key: string, fallback: T): T {
  try { const saved = localStorage.getItem(key); return saved ? JSON.parse(saved) as T : fallback; } catch { return fallback; }
}
function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function slug(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }
function escapeXml(value: string) { return value.replace(/[<>&"']/g, char => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char]!); }
function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}
function makeZip(files: { name: string; content: string }[]) {
  const encoder = new TextEncoder(); const locals: Uint8Array[] = []; const centrals: Uint8Array[] = []; let offset = 0;
  const u16 = (v: number) => [v & 255, (v >>> 8) & 255]; const u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  const join = (parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { out.set(part, at); at += part.length; } return out; };
  for (const file of files) {
    const name = encoder.encode(file.name); const body = encoder.encode(file.content); const crc = crc32(body);
    const local = join([new Uint8Array([0x50,0x4b,0x03,0x04,...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(body.length),...u32(body.length),...u16(name.length),...u16(0)]), name, body]);
    const central = join([new Uint8Array([0x50,0x4b,0x01,0x02,...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(body.length),...u32(body.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]), name]);
    locals.push(local); centrals.push(central); offset += local.length;
  }
  const centralData = join(centrals); const end = new Uint8Array([0x50,0x4b,0x05,0x06,...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(centralData.length),...u32(offset),...u16(0)]);
  const blobParts = [...locals, centralData, end].map(part => Uint8Array.from(part).buffer as ArrayBuffer);
  return new Blob(blobParts, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
function exportReport(report: Report, data: RowSet, info: { vehicles: string[]; start: string; end: string; generatedAt: string }, format: ExportFormat) {
  const selected = info.vehicles.length ? info.vehicles.join("; ") : "All authorised demo vehicles";
  const category = categoryName(report.category);
  const filename = `${slug(report.name)}-${info.start}-to-${info.end}`;
  const metadata: [string, string][] = [["Report Name", report.name], ["Report Category", category], ["Company", [...new Set(info.vehicles.map(plate => DEMO_REPORT_VEHICLES.find(v => v.plate === plate)?.company).filter(Boolean))].join(", ") || "All authorised demo companies"], [info.vehicles.length === 1 ? "Vehicle Registration" : "Selected Vehicles", selected], ["Reporting Period", `${info.start} to ${info.end}`], ["Generated On", info.generatedAt], ["Records", String(data.rows.length)]];
  const totalPattern = /^(total )?(distance|kilometres|mileage|quantity|fuel|expense|cost|revenue|passenger|students? boarded|students? alighted|trips|stops|duration|idle duration|driving time|offline minutes|online minutes|gps fixes|events|records)/i;
  const totalValues = data.headers.map((header, column) => {
    if (!totalPattern.test(header)) return "";
    const values = data.rows.map(row => String(row[column] ?? "").replace(/,/g, "").match(/-?\d+(?:\.\d+)?/)?.[0]).filter(Boolean).map(Number);
    if (!values.length) return "";
    const sum = values.reduce((acc, value) => acc + value, 0);
    const sample = data.rows.find(row => row[column])?.[column] ?? "";
    const numeric = sum.toLocaleString("en-IN", { maximumFractionDigits: 2 });
    if (String(sample).includes("₹")) return `₹${numeric}`;
    if (String(sample).includes("$")) return `$${numeric}`;
    const unit = String(sample).match(/\s*(km\/h|km|m\/s²|L|h|min|%|PSI)$/i)?.[1];
    return `${numeric}${unit ? ` ${unit}` : ""}`;
  });
  const totalRow = totalValues.some(Boolean) ? data.headers.map((_, index) => index === 0 ? "TOTAL" : totalValues[index] ?? "") : null;
  if (format === "CSV") {
    const csv = [data.headers, ...data.rows].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    downloadBlob(`${filename}.csv`, new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" })); return;
  }
  const colRef = (index: number) => { let n=index+1, out=""; while(n){const r=(n-1)%26;out=String.fromCharCode(65+r)+out;n=Math.floor((n-1)/26);}return out; };
  if (format === "XLSX") {
    const overview = [["ROADLENZ"], ["Vehicle Intelligence & Telematics"], ["Powered by BigFox Engineering Private Limited"], [], [report.name], [report.description], ["Report Information"], ...metadata, [], ["Record Count", String(data.rows.length)], [], ["ROADLENZ — Powered by BigFox Engineering Private Limited"], [`Generated ${info.generatedAt}`]];
    const xmlRows = (rows: string[][], styleHeaderAt = -1, overviewSheet = false) => rows.map((row, ri) => {
      const rowStyle = overviewSheet && ri === 0 ? 1 : overviewSheet && [4, 6].includes(ri) ? 4 : !overviewSheet && totalRow && ri === rows.length - 1 ? 5 : -1;
      const height = overviewSheet && ri === 0 ? 30 : overviewSheet && ri === 4 ? 26 : ri === styleHeaderAt ? 28 : 22;
      return `<row r="${ri+1}" ht="${height}" customHeight="1">${row.map((cell, ci)=>{
        const style = rowStyle >= 0 ? rowStyle : ri === styleHeaderAt ? 2 : overviewSheet && ci === 0 && ri > 6 && row.length > 1 ? 5 : overviewSheet ? 0 : 3;
        const ref = `${colRef(ci)}${ri+1}`;
        return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(String(cell))}</t></is></c>`;
      }).join("")}</row>`;
    }).join("");
    const tableRows = [data.headers, ...data.rows, ...(totalRow ? [totalRow] : [])];
    const widths = data.headers.map((header, index) => Math.min(48, Math.max(16, header.length + 4, ...data.rows.slice(0, 250).map(row => Math.min(48, String(row[index] ?? "").length + 2)))));
    const cols = widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
    const workbook = makeZip([
      {name:"[Content_Types].xml",content:`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`},
      {name:"_rels/.rels",content:`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
      {name:"xl/workbook.xml",content:`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Report Overview" sheetId="1" r:id="rId1"/><sheet name="Detailed Records" sheetId="2" r:id="rId2"/></sheets></workbook>`},
      {name:"xl/_rels/workbook.xml.rels",content:`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
      {name:"xl/styles.xml",content:`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="10"/><name val="Arial"/><color rgb="FF000000"/></font><font><b/><sz val="17"/><name val="Arial"/><color rgb="FF000000"/></font><font><b/><sz val="10"/><name val="Arial"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="11"/><name val="Arial"/><color rgb="FF000000"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF666666"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6E6E6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFB7B7B7"/></left><right style="thin"><color rgb="FFB7B7B7"/></right><top style="thin"><color rgb="FFB7B7B7"/></top><bottom style="thin"><color rgb="FFB7B7B7"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>`},
      {name:"xl/worksheets/sheet1.xml",content:`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><sheetData>${xmlRows(overview, -1, true)}</sheetData></worksheet>`},
      {name:"xl/worksheets/sheet2.xml",content:`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${xmlRows(tableRows,0)}</sheetData><autoFilter ref="A1:${colRef(Math.max(0,data.headers.length-1))}${Math.max(1,data.rows.length+1)}"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="${data.headers.length>6?'landscape':'portrait'}" fitToWidth="1" fitToHeight="0"/><printOptions horizontalCentered="1"/><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr></worksheet>`}
    ]);
    downloadBlob(`${filename}.xlsx`, workbook); return;
  }
  const doc = new jsPDF({ orientation: data.headers.length > 6 ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const pageW=doc.internal.pageSize.getWidth(), pageH=doc.internal.pageSize.getHeight(), margin=13, bottom=18;
  const drawHeader=(continued=false)=>{let y=margin;doc.setTextColor(0);doc.setDrawColor(0);doc.setLineWidth(.45);doc.setFont("helvetica","bold");doc.setFontSize(16);doc.text("ROADLENZ",margin,y+5);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text("Vehicle Intelligence & Telematics",margin+34,y+1);doc.text("Powered by BigFox Engineering Private Limited",margin+34,y+6);doc.line(margin,y+10,pageW-margin,y+10);y+=18;doc.setFont("helvetica","bold");doc.setFontSize(13);doc.text(report.name,margin,y);y+=5;doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text(`${category}  |  ${report.description}`,margin,y,{maxWidth:pageW-margin*2});y+=7;if(continued){doc.setFont("helvetica","italic");doc.text("(continued)",pageW-margin,y,{align:"right"});y+=3;}return y;};
  const drawFooter=()=>{const total=doc.getNumberOfPages();for(let page=1;page<=total;page++){doc.setPage(page);doc.setDrawColor(100);doc.setLineWidth(.25);doc.line(margin,pageH-13,pageW-margin,pageH-13);doc.setTextColor(60);doc.setFont("helvetica","normal");doc.setFontSize(7);doc.text("ROADLENZ — Powered by BigFox Engineering Private Limited",margin,pageH-8);doc.text(`Generated ${info.generatedAt}  |  Page ${page} of ${total}`,pageW-margin,pageH-8,{align:"right"});}};
  let y=drawHeader();doc.setFont("helvetica","bold");doc.setFontSize(9);doc.text("Report Information",margin,y);y+=4;
  const half=(pageW-margin*2)/2;
  for(let i=0;i<metadata.length;i+=2){const pair=metadata.slice(i,i+2);const lines=pair.map(entry=>doc.splitTextToSize(entry[1]||"—",half-38));const rh=Math.max(8,...lines.map(row=>row.length*3.2+2));pair.forEach((entry,j)=>{const x=margin+j*half;doc.setFillColor(235,235,235);doc.setDrawColor(150);doc.rect(x,y,half,rh,"FD");doc.setTextColor(0);doc.setFont("helvetica","bold");doc.setFontSize(7);doc.text(entry[0],x+2,y+4.5);doc.setFont("helvetica","normal");doc.setFontSize(7);doc.text(lines[j],x+35,y+4.5,{maxWidth:half-38});});y+=rh;}
  y+=3;doc.setFont("helvetica","bold");doc.setFontSize(9);doc.text("Detailed Records",margin,y);y+=4;
  const n=Math.max(1,data.headers.length), usableW=pageW-margin*2, weights=data.headers.map((h,i)=>Math.min(34,Math.max(12,h.length+2,...data.rows.slice(0,80).map(r=>Math.min(34,String(r[i]??"").length))))), weightSum=weights.reduce((sum,w)=>sum+w,0), widths=weights.map(w=>usableW*w/weightSum), headerH=11;
  const paintHead=()=>{let x=margin;doc.setFillColor(222,222,222);doc.setDrawColor(70);doc.setFont("helvetica","bold");doc.setFontSize(n>10?6:7);data.headers.forEach((h,i)=>{doc.rect(x,y,widths[i],headerH,"FD");const lines=doc.splitTextToSize(h,widths[i]-2);doc.text(lines.slice(0,3),x+1,y+3,{maxWidth:widths[i]-2});x+=widths[i];});y+=headerH;};
  if(!data.rows.length){doc.setFont("helvetica","normal");doc.setFontSize(9);doc.text("No records were available for the selected vehicles and reporting period.",margin,y+5);}
  else {paintHead();for(let ri=0;ri<data.rows.length;ri++){const row=data.rows[ri];doc.setFont("helvetica","normal");doc.setFontSize(n>10?6:7);const cells=row.map((v,i)=>doc.splitTextToSize(String(v),Math.max(7,widths[i]-3)));const rh=Math.max(7,...cells.map(lines=>lines.length*3.2+2));if(y+rh>pageH-bottom){doc.addPage();y=drawHeader(true);doc.setFont("helvetica","bold");doc.setFontSize(9);doc.text("Detailed Records (continued)",margin,y);y+=4;paintHead();}let x=margin;row.forEach((value,i)=>{doc.setFillColor(ri%2?248:255,ri%2?248:255,ri%2?248:255);doc.setDrawColor(170);doc.rect(x,y,widths[i],rh,"FD");doc.setTextColor(0);const numeric=/^-?[\d,.]+(?:\s*(?:km|L|₹|%))?$/.test(String(value).trim());doc.text(cells[i].map((line: string) => line.replace(/₹/g, "INR ")),numeric?x+widths[i]-1:x+1,y+3,{align:numeric?"right":"left",maxWidth:widths[i]-2});x+=widths[i];});y+=rh;}}
  if(totalRow){if(y+9>pageH-bottom){doc.addPage();y=drawHeader(true);}y+=3;doc.setFont("helvetica","bold");doc.setFontSize(8);doc.text("Totals",margin,y);y+=3;let x=margin;doc.setFillColor(232,232,232);doc.setFont("helvetica","bold");doc.setFontSize(n>10?6:7);totalRow.forEach((value,i)=>{doc.setDrawColor(120);doc.rect(x,y,widths[i],8,"FD");if(value)doc.text(String(value).replace(/₹/g,"INR "),i>0&&String(value).match(/^[₹$]?[\d,.]+/) ? x+widths[i]-1 : x+1,y+5.2,{align:i>0&&String(value).match(/^[₹$]?[\d,.]+/)?"right":"left",maxWidth:widths[i]-2});x+=widths[i];});}
  drawFooter();downloadBlob(`${filename}.pdf`,doc.output("blob"));
}
function getReportRows(report: Report, vehicles: string[], start: string, end: string, filters: ReportFilters = DEFAULT_REPORT_FILTERS): RowSet {
  const source = report.source ?? report.id;
  const matching = DEMO_REPORT_RECORDS.filter(record => record.reportId === source);
  const records = (matching.length ? matching : createDemoReportRecords(report.id, report.category))
    .filter(record => (!vehicles.length || vehicles.includes(record.plate)) && record.date >= start && record.date <= end)
    .filter(record => filters.severity === "All severities" || Object.entries(record.fields).some(([key, value]) => /severity|risk|priority|band/i.test(key) && value.toLowerCase().includes(filters.severity.toLowerCase())))
    .filter(record => filters.threshold <= 0 || !report.id.includes("overspeed") || Number.parseFloat(record.fields.Speed ?? "0") >= filters.threshold)
    .filter(record => report.kind !== "trip" || !record.fields["Start Time"] || (record.fields["Start Time"] >= filters.startTime && record.fields["Start Time"] <= filters.endTime))
    .filter(record => report.kind !== "video" || filters.channel === "All channels" || Object.entries(record.fields).some(([key, value]) => /channel/i.test(key) && value.includes(filters.channel)))
    .filter(record => report.kind !== "fuel" || filters.station === "All stations" || Object.entries(record.fields).some(([key, value]) => /station/i.test(key) && value.includes(filters.station)))
    .filter(record => report.kind !== "distance" || filters.minimumDistance <= 0 || Object.entries(record.fields).some(([key, value]) => /distance|kilometres/i.test(key) && (Number.parseFloat(value) || 0) >= filters.minimumDistance))
    .filter(record => report.kind !== "passenger" || filters.minimumPassengerCount <= 0 || Object.entries(record.fields).some(([key, value]) => /passenger count|boarded/i.test(key) && (Number.parseFloat(value) || 0) >= filters.minimumPassengerCount))
    .filter(record => !["school", "device"].includes(report.kind) || filters.recordStatus === "All statuses" || Object.entries(record.fields).some(([key, value]) => /status|result/i.test(key) && value.toLowerCase().includes(filters.recordStatus.toLowerCase())));
  if (!records.length) return { headers: ["Vehicle Registration", "Company", "Report Date", "Demo Record"], rows: [] };
  const fields = Object.keys(records[0].fields);
  return {
    headers: ["Vehicle Registration", "Company", "Report Date", ...fields],
    rows: records.map(record => [record.plate, DEMO_REPORT_VEHICLES.find(vehicle => vehicle.plate === record.plate)?.company ?? "Demo Fleet", record.date, ...fields.map(field => record.fields[field] ?? "—")]),
  };
}
function categoryName(id: CategoryId) { return CATEGORIES.find(category => category.id === id)?.name ?? id; }

export default function ReportsPage() {
  const [params] = useSearchParams();
  const linkedId = params.get("report");
  const initialReport = REPORTS.find(report => report.id === linkedId || report.source === linkedId);
  const [category, setCategory] = useState<CategoryId | "all">(initialReport?.category ?? "gps");
  const [tab, setTab] = useState<TabId>("all");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(initialReport?.name ?? "");
  const [vehicleMenu, setVehicleMenu] = useState(false);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [selectedVehicles, setSelectedVehicles] = useState<string[]>([]);
  const [period, setPeriod] = useState<(typeof DATE_OPTIONS)[number]>("Last 30 Days");
  const [start, setStart] = useState(""); const [end, setEnd] = useState("");
  const [reportType, setReportType] = useState("all");
  const [moreFilters, setMoreFilters] = useState(false);
  const [severity, setSeverity] = useState("All severities");
  const [threshold, setThreshold] = useState(80);
  const [startTime, setStartTime] = useState("00:00");
  const [endTime, setEndTime] = useState("23:59");
  const [channel, setChannel] = useState("All channels");
  const [station, setStation] = useState("All stations");
  const [minimumDistance, setMinimumDistance] = useState(0);
  const [minimumPassengerCount, setMinimumPassengerCount] = useState(0);
  const [recordStatus, setRecordStatus] = useState("All statuses");
  const [generated, setGenerated] = useState<GeneratedReport[]>(() => readStored(STORAGE.generated, []));
  const [schedules, setSchedules] = useState<Schedule[]>(() => readStored(STORAGE.schedules, []));
  const [favourites, setFavourites] = useState<string[]>(() => readStored(STORAGE.favourites, []));
  const [generationReport, setGenerationReport] = useState<Report | null>(null);
  const [scheduleDraft, setScheduleDraft] = useState<ScheduleDraft | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [output, setOutput] = useState<ExportFormat>("CSV");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [periodDialogOpen, setPeriodDialogOpen] = useState(false);

  useEffect(() => { localStorage.setItem(STORAGE.generated, JSON.stringify(generated)); }, [generated]);
  useEffect(() => { localStorage.setItem(STORAGE.schedules, JSON.stringify(schedules)); }, [schedules]);
  useEffect(() => { localStorage.setItem(STORAGE.favourites, JSON.stringify(favourites)); }, [favourites]);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(""), 4500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const chosenRange = useMemo(() => {
    if (period === "Custom Date Range") return [start, end] as const;
    const anchor = new Date(SIM_NOW_MS); const from = new Date(anchor); const to = new Date(anchor);
    if (period === "Today") { /* same day */ }
    else if (period === "Yesterday") { from.setDate(from.getDate() - 1); to.setDate(to.getDate() - 1); }
    else if (period === "Last 7 Days") from.setDate(from.getDate() - 6);
    else if (period === "This Month") from.setDate(1);
    else if (period === "Previous Month") { from.setMonth(from.getMonth() - 1, 1); to.setDate(0); }
    else from.setDate(from.getDate() - 29);
    const fmt = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
    return [fmt(from), fmt(to)] as const;
  }, [period, start, end]);

  const filteredReports = useMemo(() => REPORTS.filter(report =>
    (category === "all" || report.category === category) &&
    (reportType === "all" || report.kind === reportType) &&
    `${report.name} ${report.description} ${categoryName(report.category)}`.toLowerCase().includes(search.trim().toLowerCase())
  ), [category, reportType, search]);
  const visible = useMemo(() => {
    const withinSelectedRange = (from: string, to: string) => !chosenRange[0] || !chosenRange[1] || (to >= chosenRange[0] && from <= chosenRange[1]);
    const vehicleScopeMatches = (plates: string[]) => !selectedVehicles.length || !plates.length || plates.some(plate => selectedVehicles.includes(plate));
    const matchesDefinition = (report: Report) => (category === "all" || report.category === category) && (reportType === "all" || report.kind === reportType);
    if (tab === "mine") return generated.filter(item => {
      const report = REPORTS.find(candidate => candidate.id === item.reportId);
      return report && matchesDefinition(report) && vehicleScopeMatches(item.vehicles) && withinSelectedRange(item.start, item.end) && `${item.reportName} ${item.scope}`.toLowerCase().includes(search.trim().toLowerCase());
    });
    if (tab === "scheduled") return schedules.map(schedule => ({ schedule, report: REPORTS.find(report => report.id === schedule.reportId)! })).filter(item => item.report && matchesDefinition(item.report) && vehicleScopeMatches(item.schedule.vehicles) && withinSelectedRange(item.schedule.start, item.schedule.end) && item.report.name.toLowerCase().includes(search.trim().toLowerCase()));
    if (tab === "favourites") return REPORTS.filter(report => favourites.includes(report.id) && matchesDefinition(report) && `${report.name} ${report.description}`.toLowerCase().includes(search.trim().toLowerCase()));
    return filteredReports;
  }, [tab, generated, schedules, favourites, search, filteredReports, category, reportType, selectedVehicles, chosenRange]);
  const [pageSize, setPageSize] = useState(10);
  const [fitRows, setFitRows] = useState(10);
  const reportSectionRef = useRef<HTMLElement>(null);
  const tableViewportRef = useRef<HTMLDivElement>(null);
  const effectivePageSize = Math.min(pageSize, Math.max(10, fitRows));
  const pageCount = Math.max(1, Math.ceil(visible.length / effectivePageSize));
  const pageRows = visible.slice((page - 1) * effectivePageSize, page * effectivePageSize);
  const demoPlates = DEMO_REPORT_VEHICLES.map(vehicle => vehicle.plate);
  const scopeLabel = selectedVehicles.length ? `${selectedVehicles.length} selected demo vehicle${selectedVehicles.length === 1 ? "" : "s"}` : "All authorised demo vehicles";
  const relatedReport = generationReport ?? filteredReports[0] ?? REPORTS[0];

  const setDatePeriod = (value: (typeof DATE_OPTIONS)[number]) => {
    setPeriod(value); setPeriodDialogOpen(value === "Custom Date Range"); setPage(1);
    if (value !== "Custom Date Range") { setStart(""); setEnd(""); }
  };
  const togglePlate = (plate: string) => setSelectedVehicles(current => current.includes(plate) ? current.filter(item => item !== plate) : [...current, plate]);
  const resetFilters = () => { setSearch(""); setCategory("all"); setReportType("all"); setSelectedVehicles([]); setVehicleSearch(""); setDatePeriod("Last 30 Days"); setMoreFilters(false); setSeverity("All severities"); setThreshold(80); setStartTime("00:00"); setEndTime("23:59"); setChannel("All channels"); setStation("All stations"); setMinimumDistance(0); setMinimumPassengerCount(0); setRecordStatus("All statuses"); setPage(1); };
  const openGenerate = (report: Report) => { setError(""); setGenerationReport(report); setOutput("CSV"); setPeriodDialogOpen(false); };
  const activeReportFilters: ReportFilters = { severity, threshold, startTime, endTime, channel, station, minimumDistance, minimumPassengerCount, recordStatus };
  const runDownload = (report: Report, plates: string[], from: string, to: string, format: ExportFormat, filters: ReportFilters = activeReportFilters) => {
    const rows = getReportRows(report, plates, from, to, filters);
    if (!rows.rows.length) throw new Error("No demo records match this report, vehicle scope and date range.");
    const generatedAt = fmtDateTime(new Date().toISOString());
    exportReport(report, rows, { vehicles: plates, start: from, end: to, generatedAt }, format);
    return { rows: rows.rows.length, generatedAt };
  };
  const generate = async () => {
    if (!generationReport) return;
    const [from, to] = chosenRange;
    if (!from || !to || from > to) { setError("Choose a valid reporting date range before generating."); return; }
    setBusy(true); setError("");
    await new Promise(resolve => setTimeout(resolve, 350));
    try {
      const result = runDownload(generationReport, selectedVehicles, from, to, output);
      const record: GeneratedReport = { id: `${Date.now()}-${Math.random().toString(36).slice(2,7)}`, reportId: generationReport.id, reportName: generationReport.name, vehicles: [...selectedVehicles], start: from, end: to, created: result.generatedAt, format: output, rows: result.rows, scope: scopeLabel, filters: activeReportFilters };
      setGenerated(current => [record, ...current]); setTab("mine"); setPage(1); setFeedback(`${record.reportName} generated with ${record.rows} simulated vehicle record${record.rows === 1 ? "" : "s"}.`); setGenerationReport(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to generate this demo report."); }
    finally { setBusy(false); }
  };
  const showPreview = (report: Report, plates = selectedVehicles, from = chosenRange[0], to = chosenRange[1], generatedAt = fmtDateTime(new Date().toISOString()), filters: ReportFilters = activeReportFilters) => setPreview({ report, vehicles: plates, start: from, end: to, generatedAt, filters });
  const makeSchedule = (report: Report, schedule?: Schedule) => setScheduleDraft(schedule ? { ...schedule } : { id: `${Date.now()}`, reportId: report.id, vehicles: [...selectedVehicles], start: chosenRange[0], end: chosenRange[1], cadence: "Weekly", format: "CSV", enabled: true });
  const saveSchedule = () => {
    if (!scheduleDraft || !scheduleDraft.start || !scheduleDraft.end || scheduleDraft.start > scheduleDraft.end) { setError("Choose a valid date range for this schedule."); return; }
    const saved = { ...scheduleDraft, updated: fmtDateTime(new Date().toISOString()) };
    setSchedules(current => current.some(item => item.id === saved.id) ? current.map(item => item.id === saved.id ? saved : item) : [saved, ...current]);
    setScheduleDraft(null); setFeedback(`${REPORTS.find(report => report.id === saved.reportId)?.name ?? "Report"} schedule saved locally for UI testing.`); setError("");
  };
  const pageButtons = Array.from({ length: Math.min(pageCount, 5) }, (_, index) => Math.max(1, Math.min(pageCount - 4, page - 2)) + index);

  useLayoutEffect(() => {
    const section = reportSectionRef.current;
    if (!section) return;
    const updateFit = () => {
      const viewport = tableViewportRef.current;
      if (!viewport) return;
      const headHeight = viewport.querySelector("thead")?.getBoundingClientRect().height ?? 36;
      const rows = [...viewport.querySelectorAll<HTMLTableRowElement>("tbody tr")];
      if (!rows.length) { setFitRows(1); return; }
      const averageHeight = rows.reduce((sum, row) => sum + row.getBoundingClientRect().height, 0) / rows.length;
      const availableHeight = viewport.getBoundingClientRect().height - headHeight;
      const count = Math.max(1, Math.floor(availableHeight / (averageHeight + 3)));
      setFitRows(current => current === count ? current : count);
    };
    const observer = new ResizeObserver(updateFit);
    observer.observe(section);
    if (tableViewportRef.current) observer.observe(tableViewportRef.current);
    const frame = requestAnimationFrame(updateFit);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [pageSize, pageRows.length, tab, category, feedback, moreFilters]);
  useEffect(() => { setPage(current => Math.min(current, pageCount)); }, [pageCount]);

  const activeCategoryName = category === "all" ? "All Reports" : categoryName(category);
  const activeCategoryCount = category === "all" ? REPORTS.length : REPORTS.filter(report => report.category === category).length;
  const activeVisual = category === "all" ? { icon: BarChart3, description: "Explore operational reports and insights across your complete fleet.", accent: "from-blue-400/20 to-cyan-300/5" } : CATEGORY_VISUALS[category];
  const BannerIcon = activeVisual.icon;
  return <div className="h-full min-h-0 bg-[#f7f9fc] text-navy-900"><main className="flex h-full min-w-0 flex-col overflow-hidden">
    <div className="mx-auto flex h-full min-h-0 w-full max-w-none flex-col gap-1 px-2 py-1">
      <header className="flex min-h-[42px] shrink-0 flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2.5"><BackButton fallbackTo="/dashboard"/><div><h1 className="text-[20px] font-semibold leading-6 tracking-tight text-[#0b1f3a]">Reports &amp; Analytics</h1><p className="mt-0.5 text-[14px] leading-5 text-navy-600">Monitor, analyse and optimise your vehicle operations through detailed reports.</p></div></div><div className="flex items-center gap-3"><span className="flex items-center gap-2 border-l border-navy-200 pl-3 text-blue-700"><FileBarChart2 className="size-5"/><span className="leading-tight"><b className="block text-base text-navy-900">{REPORTS.length}</b><small className="text-[12px] text-navy-600">Reports</small></span></span><Button variant="outline" size="sm" className="h-8 bg-white" onClick={() => { setSearch(""); setFeedback("Catalogue refreshed from the local demo definitions."); }}><RefreshCw className="size-3.5"/>Refresh</Button></div></header>
      <section aria-label={`${activeCategoryName} report category`} className="relative isolate flex min-h-[72px] shrink-0 items-center overflow-hidden rounded-lg border border-blue-200/50 bg-gradient-to-r from-[#0d2c61] via-[#1558ad] to-[#2576ca] px-5 py-2 text-white shadow-sm sm:px-6"><div className={cn("pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r",activeVisual.accent)}/><div className="relative z-10 flex min-w-0 items-center gap-5 sm:gap-7"><span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white shadow-inner sm:size-12"><BannerIcon className="size-7 sm:size-8"/></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-[21px] font-semibold tracking-tight sm:text-[22px]">{activeCategoryName}</h2><span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[12px] font-semibold">{activeCategoryCount} Reports</span></div><p className="mt-1 max-w-xl text-[13px] leading-5 text-blue-50/90">{activeVisual.description}</p></div></div><ReportBannerArtwork category={category}/></section>
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[clamp(260px,19.5vw,305px)_minmax(0,1fr)] lg:items-stretch"><aside aria-label="Report categories" className="flex min-h-0 flex-col rounded-lg border border-navy-200 bg-white p-1.5 shadow-sm"><div className="mb-2 flex shrink-0 items-center gap-2 px-1 pt-1"><BarChart3 className="size-5 text-blue-600"/><div><h2 className="text-[13px] font-semibold leading-4 text-navy-900">Report Categories</h2><p className="text-[11px] leading-4 text-navy-600">9 Categories</p></div></div><nav className="grid shrink-0 grid-cols-2 grid-rows-[repeat(4,80px)_64px] gap-1.5">{CATEGORIES.map((item,index)=>{const Icon=CATEGORY_VISUALS[item.id].icon;const count=REPORTS.filter(report=>report.category===item.id).length;const selected=category===item.id;return <button key={item.id} onClick={()=>{setCategory(item.id);setPage(1);}} aria-current={selected?"page":undefined} className={cn("relative flex min-h-0 flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition-colors",index===8&&"col-span-2",selected?"border-blue-400 bg-blue-50/80 text-blue-800":"border-slate-200 bg-white text-navy-800 hover:bg-slate-50")}><Icon className={cn("mb-1 size-5 shrink-0",selected?"text-blue-700":"text-navy-600")}/><span className="max-w-full text-[12px] font-medium leading-[15px]">{item.name}</span><span className={cn("absolute right-1.5 top-1.5 min-w-5 rounded-full px-1 text-center text-[10px] font-semibold tabular-nums",selected?"bg-blue-100 text-blue-700":"bg-slate-100 text-navy-500")}>{count}</span></button>})}</nav><div className="mt-2 flex min-h-[62px] shrink-0 items-center gap-2 rounded-lg bg-[#1260bd] px-3 py-2 text-white"><span className="flex size-10 shrink-0 items-center justify-center"><Activity className="size-7"/></span><div className="min-w-0"><p className="text-[12px] font-semibold leading-4">Smarter Insights.</p><p className="text-[12px] leading-4 text-blue-100">Safer Journeys.</p></div><ChevronRight className="ml-auto size-4 shrink-0"/></div></aside><div className="flex min-h-0 min-w-0 flex-col gap-2">
        <section aria-label="Report filters" className="shrink-0 rounded-md border border-navy-200 bg-white p-1">
          <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1.5fr)_minmax(135px,1fr)_minmax(140px,1fr)_minmax(130px,1fr)_auto_auto_auto] lg:gap-1.5">
            <label className="min-w-0"><span className="mb-1 block text-[12px] font-semibold text-navy-700">Search reports</span><span className="relative block"><Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-navy-500"/><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Name or description" aria-label="Search reports" className="h-8 w-full rounded border border-navy-200 pl-9 pr-3 text-[14px] outline-none focus:border-blue-400"/></span></label>
            <div className="relative min-w-0"><span className="mb-1 block text-[12px] font-semibold text-navy-700">Vehicle</span><button aria-label="Vehicle selector" onClick={() => setVehicleMenu(open => !open)} className="flex h-8 w-full items-center justify-between rounded border border-navy-200 bg-white px-3 text-[14px]"><span className="truncate">{selectedVehicles.length ? `${selectedVehicles.length} selected` : "All Vehicles"}</span><ChevronDown className="size-3.5 shrink-0"/></button>{vehicleMenu&&<div className="absolute left-0 top-[3.8rem] z-40 w-64 rounded-md border border-navy-200 bg-white p-2 shadow-xl"><label className="relative mb-1 block"><Search className="absolute left-2 top-1/2 size-3 -translate-y-1/2 text-navy-400"/><input value={vehicleSearch} onChange={e=>setVehicleSearch(e.target.value)} placeholder="Search vehicle number" className="h-7 w-full rounded border border-navy-200 pl-7 text-[12px]"/></label><div className="flex justify-between border-b border-navy-100 pb-1"><button onClick={() => setSelectedVehicles([...demoPlates])} className="px-1 text-[12px] font-semibold text-blue-700">Select all</button><button onClick={() => setSelectedVehicles([])} className="px-1 text-[12px] text-navy-600">Clear selection</button></div><div className="max-h-40 overflow-y-auto pt-1">{DEMO_REPORT_VEHICLES.filter(vehicle => vehicle.plate.toLowerCase().includes(vehicleSearch.toLowerCase())).map(vehicle => <label key={vehicle.plate} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[12px] hover:bg-navy-50"><input type="checkbox" checked={selectedVehicles.includes(vehicle.plate)} onChange={() => togglePlate(vehicle.plate)}/><span>{vehicle.plate}</span><span className="ml-auto text-navy-400">{vehicle.company}</span></label>)}</div></div>}</div>
            <label className="min-w-0"><span className="mb-1 block text-[12px] font-semibold text-navy-700">Date range</span><select value={period} onChange={event => setDatePeriod(event.target.value as (typeof DATE_OPTIONS)[number])} className="h-8 w-full rounded border border-navy-200 bg-white px-3 text-[14px]">{DATE_OPTIONS.filter(option => option !== "Custom Date Range").map(option => <option key={option}>{option}</option>)}<option>Custom Date Range</option></select></label>
            <label className="min-w-0"><span className="mb-1 block text-[12px] font-semibold text-navy-700">Report type</span><select value={reportType} onChange={event => { setReportType(event.target.value); setPage(1); }} className="h-8 w-full rounded border border-navy-200 bg-white px-3 text-[14px]"><option value="all">All types</option>{["trip","distance","event","driving","video","safety","fuel","passenger","school","device"].map(type => <option key={type} value={type}>{type[0].toUpperCase()+type.slice(1)}</option>)}</select></label>
            <button onClick={() => setMoreFilters(open => !open)} aria-expanded={moreFilters} className={cn("mb-0 flex h-8 items-center gap-2 whitespace-nowrap rounded border border-navy-200 px-3 text-[13px]", moreFilters && "border-blue-300 bg-blue-50")}><Filter className="size-3.5"/>More Filters<ChevronDown className="size-3"/></button>
            <button onClick={resetFilters} className="mb-0 h-8 whitespace-nowrap px-2 text-[13px] font-semibold text-navy-600 hover:text-blue-700">Clear filters</button>
            <button onClick={() => openGenerate(initialReport ?? filteredReports[0] ?? REPORTS[0])} className="mb-0 flex h-8 items-center gap-2 whitespace-nowrap rounded bg-[#1558ad] px-3 text-xs font-semibold text-white hover:bg-[#0f4b98]"><Play className="size-3"/>Generate</button>
          </div>
          {(moreFilters || periodDialogOpen) && <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-navy-100 pt-2">
            <span className="text-[12px] font-semibold text-navy-700">Reporting period</span>
            {period === "Custom Date Range" && <><label className="flex h-7 items-center gap-1 rounded border border-navy-200 px-2 text-[12px]">From<input aria-label="Start date" type="date" value={start} onChange={e=>setStart(e.target.value)} className="h-6 border-0 p-0 text-[12px]"/></label><label className="flex h-7 items-center gap-1 rounded border border-navy-200 px-2 text-[12px]">To<input aria-label="End date" type="date" value={end} onChange={e=>setEnd(e.target.value)} className="h-6 border-0 p-0 text-[12px]"/></label></>}
            {relatedReport.kind === "driving" || relatedReport.kind === "safety" || relatedReport.kind === "event" ? <label className="flex items-center gap-1.5 text-[12px] text-navy-600">Severity<select value={severity} onChange={e=>setSeverity(e.target.value)} className="h-7 rounded border border-navy-200 bg-white px-2 text-[12px]"><option>All severities</option><option>High</option><option>Medium</option><option>Low</option></select></label> : null}
            {relatedReport.id.includes("overspeed") && <label className="flex items-center gap-1.5 text-[12px] text-navy-600">Speed threshold<input type="number" value={threshold} onChange={e=>setThreshold(Number(e.target.value))} className="h-7 w-16 rounded border border-navy-200 px-2 text-[12px]"/>km/h</label>}
            {relatedReport.kind === "trip" && <><label className="flex items-center gap-1 text-[12px] text-navy-600">Start time<input type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} className="h-7 rounded border border-navy-200 px-1.5 text-[12px]"/></label><label className="flex items-center gap-1 text-[12px] text-navy-600">End time<input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)} className="h-7 rounded border border-navy-200 px-1.5 text-[12px]"/></label></>}
            {relatedReport.kind === "video" && <label className="flex items-center gap-1.5 text-[12px] text-navy-600">Camera channel<select value={channel} onChange={e=>setChannel(e.target.value)} className="h-7 rounded border border-navy-200 bg-white px-2 text-[12px]"><option>All channels</option><option>Front CH1</option><option>Rear CH2</option><option>Driver CH3</option><option>Cargo CH4</option></select></label>}
            {relatedReport.kind === "fuel" && <label className="flex items-center gap-1.5 text-[12px] text-navy-600">Fuel station<select value={station} onChange={e=>setStation(e.target.value)} className="h-7 rounded border border-navy-200 bg-white px-2 text-[12px]"><option>All stations</option><option>IndianOil</option><option>HP</option><option>Shell</option><option>Bharat</option></select></label>}
            {relatedReport.kind === "distance" && <label className="flex items-center gap-1.5 text-[12px] text-navy-600">Minimum distance<input type="number" min="0" value={minimumDistance} onChange={e=>setMinimumDistance(Number(e.target.value))} className="h-7 w-16 rounded border border-navy-200 px-2 text-[12px]"/>km</label>}
            {relatedReport.kind === "passenger" && <label className="flex items-center gap-1.5 text-[12px] text-navy-600">Minimum passenger count<input type="number" min="0" value={minimumPassengerCount} onChange={e=>setMinimumPassengerCount(Number(e.target.value))} className="h-7 w-16 rounded border border-navy-200 px-2 text-[12px]"/></label>}
            {(relatedReport.kind === "school" || relatedReport.kind === "device") && <label className="flex items-center gap-1.5 text-[12px] text-navy-600">Record status<select value={recordStatus} onChange={e=>setRecordStatus(e.target.value)} className="h-7 rounded border border-navy-200 bg-white px-2 text-[12px]"><option>All statuses</option><option>Complete</option><option>Review</option><option>Due soon</option><option>Scheduled</option></select></label>}
            <span className="text-[12px] text-navy-400">Filters apply to simulated report records only.</span>
          </div>}
        </section>
        <div className="flex h-7 shrink-0 items-end gap-4 border-b border-navy-200">{([["all","All Reports",BarChart3],["mine","My Reports",FileBarChart2],["scheduled","Scheduled Reports",CalendarDays],["favourites","Favourites",Star]] as [TabId,string,LucideIcon][]).map(([id,label,Icon])=><button key={id} onClick={()=>{setTab(id);setPage(1)}} className={cn("flex h-7 items-center gap-1.5 border-b-2 px-1 text-[13px] font-semibold",tab===id?"border-blue-600 text-blue-700":"border-transparent text-navy-600 hover:text-navy-900")}><Icon className="size-4"/>{label}</button>)}</div>
        {feedback && <div role="status" className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[12px] text-emerald-800">{feedback}<button aria-label="Dismiss" onClick={() => setFeedback("")}><X className="size-3"/></button></div>}
        <section ref={reportSectionRef} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-navy-200 bg-white">
          <div className="flex min-h-[36px] shrink-0 items-center justify-between border-b border-navy-100 bg-[#f6f8fc] px-3 py-1.5"><div><h2 className="text-[17px] font-semibold">{tab === "all" ? "Available Reports" : tab === "mine" ? "My Reports" : tab === "scheduled" ? "Scheduled Reports" : "Favourites"} <span className="font-normal text-navy-500">({tab === "all" ? pageRows.length : visible.length})</span></h2><p className="text-[12px] text-navy-600">{tab === "all" ? `${category === "all" ? "All categories" : categoryName(category)} · simulated demo report records` : tab === "scheduled" ? "Local schedule previews only — no background jobs or emails." : tab === "mine" ? "Generated reports saved in this browser." : "Saved report favourites."}</p></div></div>
          {tab === "all" || tab === "favourites" ? <div ref={tableViewportRef} className="min-h-0 flex-1 overflow-hidden"><table className="w-full table-fixed text-[13px]"><thead className="h-7 bg-[#f0f4fa]"><tr className="text-left text-[12px] font-semibold text-navy-800">{[["Report","w-[22%]"],["Description",""],["Last Generated","w-[130px]"],["Availability","w-[120px]"],["Actions","w-[250px]"]].map(([label,width]) => <th key={label} className={cn("px-3 py-1",width)}>{label}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{pageRows.map(item => { const report=item as Report; const schedule=schedules.find(entry=>entry.reportId===report.id&&entry.enabled); const latest=generated.find(entry=>entry.reportId===report.id); const status=latest?"Ready":schedule?"Scheduled":"Not Generated"; return <tr key={report.id} className="hover:bg-slate-50"><td className="px-2.5 py-0.5 align-middle"><div className="flex min-w-0 items-center gap-2" title={report.name}><span className="flex size-6 shrink-0 items-center justify-center rounded bg-blue-50 text-blue-700"><FileBarChart2 className="size-3.5"/></span><span className="break-words text-[13px] font-semibold leading-4 text-navy-900">{report.name}</span></div></td><td className="whitespace-normal break-words px-2.5 py-0.5 align-middle text-[12px] leading-4 text-navy-700">{report.description}</td><td className="whitespace-nowrap px-2 py-0.5 align-middle text-[12px] leading-4 tabular-nums text-navy-700">{latest?.created??"—"}</td><td className="whitespace-nowrap px-2 py-0.5 align-middle"><span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[12px] leading-4 font-medium",status==="Ready"?"bg-emerald-50 text-emerald-700":status==="Scheduled"?"bg-blue-50 text-blue-700":"bg-slate-100 text-slate-600")}>{status}</span></td><td className="whitespace-nowrap px-1 py-0.5 align-middle"><div className="grid w-max grid-cols-[minmax(68px,auto)_minmax(68px,auto)_24px_24px] items-center gap-1"><button onClick={()=>openGenerate(report)} className="inline-flex h-6 shrink-0 items-center justify-center rounded bg-[#1558ad] px-2 text-[12px] font-semibold whitespace-nowrap text-white hover:bg-blue-800">Generate</button><button onClick={()=>showPreview(report)} className="inline-flex h-6 shrink-0 items-center justify-center gap-1 rounded border border-navy-200 px-1.5 text-[12px] whitespace-nowrap hover:bg-navy-50"><Eye className="size-3 shrink-0"/>Preview</button><button title="Favourite" aria-label={favourites.includes(report.id)?`Remove ${report.name} from favourites`:`Add ${report.name} to favourites`} onClick={()=>setFavourites(current=>current.includes(report.id)?current.filter(id=>id!==report.id):[...current,report.id])} className={cn("flex size-6 shrink-0 items-center justify-center rounded",favourites.includes(report.id)?"text-amber-500":"text-navy-400 hover:text-amber-500")}><Star className={cn("size-4",favourites.includes(report.id)&&"fill-current")}/></button><button title={schedule?"Edit schedule":"Create schedule"} aria-label={`${schedule?"Edit":"Schedule"} ${report.name}`} onClick={()=>makeSchedule(report,schedule)} className="flex size-6 shrink-0 items-center justify-center rounded text-navy-500 hover:bg-navy-50 hover:text-blue-700">{schedule?<Pencil className="size-4"/>:<CalendarDays className="size-4"/>}</button></div></td></tr>; })}</tbody></table>{visible.length===0&&<div className="px-3 py-5 text-center text-[13px] text-navy-500">No reports match your search and filters.</div>}</div> : tab === "mine" ? <div ref={tableViewportRef} className="min-h-0 flex-1 overflow-hidden"><table className="w-full table-fixed text-[13px]"><thead className="bg-[#f0f4fa] text-left text-[12px]"><tr>{["Report","Vehicle scope","Date range","Generated","Format","Rows","Actions"].map(label=><th key={label} className="px-3 py-3 font-semibold text-[12px]">{label}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{pageRows.map(item=>{const record=item as GeneratedReport;const report=REPORTS.find(candidate=>candidate.id===record.reportId)!;return <tr key={record.id} className="h-[52px]"><td className="px-3 py-3 font-semibold text-[12px]">{record.reportName}</td><td className="px-2.5 py-2">{record.scope}</td><td className="px-2.5 py-2">{record.start} – {record.end}</td><td className="px-2.5 py-2">{record.created}</td><td className="px-2.5 py-2">{record.format}</td><td className="px-2.5 py-2">{record.rows}</td><td className="px-2.5 py-2"><div className="flex gap-1"><button onClick={()=>runDownload(report,record.vehicles,record.start,record.end,record.format,record.filters??DEFAULT_REPORT_FILTERS)} className="flex items-center gap-1 rounded border px-2 py-1 text-[12px]"><Download className="size-3"/>Download</button><button onClick={()=>showPreview(report,record.vehicles,record.start,record.end,record.created,record.filters??DEFAULT_REPORT_FILTERS)} className="rounded border px-2 py-1 text-[12px]">Preview</button><button aria-label={`Delete ${record.reportName}`} onClick={()=>setGenerated(current=>current.filter(entry=>entry.id!==record.id))} className="rounded p-1 text-navy-500"><Trash2 className="size-3.5"/></button></div></td></tr>})}</tbody></table>{visible.length===0&&<div className="p-5 text-center text-[13px] text-navy-500">No generated reports match your search.</div>}</div> : <div ref={tableViewportRef} className="min-h-0 flex-1 overflow-hidden"><table className="w-full table-fixed text-[13px]"><thead className="bg-[#f0f4fa] text-left text-[12px]"><tr>{["Report","Vehicle scope","Frequency","Export","Status","Updated","Actions"].map(label=><th key={label} className="px-3 py-3 font-semibold text-[12px]">{label}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{pageRows.map(item=>{const {schedule,report}=item as {schedule:Schedule;report:Report};return <tr key={schedule.id} className="h-[52px]"><td className="px-3 py-3 font-semibold text-[12px]">{report.name}</td><td className="px-2.5 py-2">{schedule.vehicles.length?`${schedule.vehicles.length} selected`:`All authorised demo vehicles`}</td><td className="px-2.5 py-2">{schedule.cadence}</td><td className="px-2.5 py-2">{schedule.format}</td><td className="px-2.5 py-2"><button onClick={()=>setSchedules(current=>current.map(entry=>entry.id===schedule.id?{...entry,enabled:!entry.enabled}:entry))} className={cn("rounded-full px-2 py-1 text-[12px]",schedule.enabled?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-600")}>{schedule.enabled?"Enabled":"Disabled"}</button></td><td className="px-2.5 py-2">{schedule.updated}</td><td className="px-2.5 py-2"><div className="flex gap-1"><button onClick={()=>makeSchedule(report,schedule)} className="rounded border px-2 py-1 text-[12px]">Edit</button><button onClick={()=>setSchedules(current=>current.filter(entry=>entry.id!==schedule.id))} className="rounded border px-2 py-1 text-[12px]">Delete</button></div></td></tr>})}</tbody></table>{visible.length===0&&<div className="p-5 text-center text-[13px] text-navy-500">No scheduled reports match your search.</div>}</div>}
          <div className="flex min-h-8 shrink-0 flex-wrap items-center justify-between gap-1 border-t border-navy-100 px-3 py-1 text-[12px] text-navy-600"><span>Showing {visible.length?(page-1)*effectivePageSize+1:0}–{Math.min(page*effectivePageSize,visible.length)} of {visible.length} reports</span><div className="flex items-center gap-1"><button aria-label="First page" disabled={page<=1} onClick={()=>setPage(1)} className="rounded border border-navy-200 p-1 disabled:opacity-40"><ChevronsLeft className="size-3.5"/></button><button aria-label="Previous page" disabled={page<=1} onClick={()=>setPage(current=>Math.max(1,current-1))} className="rounded border border-navy-200 p-1 disabled:opacity-40"><ChevronLeft className="size-3.5"/></button>{pageButtons.map(number=><button key={number} aria-current={page===number?"page":undefined} onClick={()=>setPage(number)} className={cn("rounded border px-2 py-1",page===number?"border-blue-600 bg-blue-600 text-white":"border-navy-200")}>{number}</button>)}<button aria-label="Next page" disabled={page>=pageCount} onClick={()=>setPage(current=>Math.min(pageCount,current+1))} className="rounded border border-navy-200 p-1 disabled:opacity-40"><ChevronRight className="size-3.5"/></button><button aria-label="Last page" disabled={page>=pageCount} onClick={()=>setPage(pageCount)} className="rounded border border-navy-200 p-1 disabled:opacity-40"><ChevronsRight className="size-3.5"/></button></div><label className="flex items-center gap-1.5 whitespace-nowrap">Rows per page<select aria-label="Rows per page" value={effectivePageSize} onChange={event=>{setPageSize(Number(event.target.value));setPage(1);}} className="h-7 rounded border border-navy-200 bg-white px-2 text-[12px]">{[5,8,10,20].map(size=><option key={size} value={size}>{size}</option>)}</select></label></div>
        </section>
      </div></div>
    </div>
    </main>
    {generationReport&&<div className="fixed inset-0 z-[2000] flex justify-end bg-navy-950/40"><section role="dialog" aria-modal="true" aria-label="Generate report" className="flex h-full w-full max-w-[520px] flex-col overflow-y-auto bg-white shadow-2xl"><header className="flex items-center justify-between border-b border-navy-200 px-5 py-4"><div><h2 className="text-base font-bold">Configure report</h2><p className="text-xs text-navy-500">Frontend-only sample output</p></div><button aria-label="Close" onClick={()=>setGenerationReport(null)}><X className="size-4"/></button></header><div className="flex-1 space-y-4 p-5"><div><label className="mb-1 block text-[11px] font-semibold">Report</label><select value={generationReport.id} onChange={e=>setGenerationReport(REPORTS.find(report=>report.id===e.target.value)??generationReport)} className="h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs">{REPORTS.map(report=><option key={report.id} value={report.id}>{report.name}</option>)}</select><p className="mt-1 text-[11px] text-navy-500">{generationReport.description}</p></div><div><label className="mb-1 block text-[11px] font-semibold">Vehicles</label><div className="rounded border border-navy-200 p-2"><div className="flex justify-between pb-1"><button onClick={()=>setSelectedVehicles([...demoPlates])} className="text-[10px] font-semibold text-blue-700">Select all demo vehicles</button><button onClick={()=>setSelectedVehicles([])} className="text-[10px] text-navy-500">All authorised vehicles</button></div>{DEMO_REPORT_VEHICLES.map(vehicle=><label key={vehicle.plate} className="flex items-center gap-2 border-t border-navy-50 py-1.5 text-xs"><input type="checkbox" checked={selectedVehicles.includes(vehicle.plate)} onChange={()=>togglePlate(vehicle.plate)}/><span>{vehicle.plate}</span><span className="ml-auto text-navy-500">{vehicle.company} · {vehicle.type}</span></label>)}</div></div><div className="grid grid-cols-2 gap-3"><label className="text-[11px] font-semibold">Reporting period<select value={period} onChange={e=>setDatePeriod(e.target.value as (typeof DATE_OPTIONS)[number])} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs">{DATE_OPTIONS.map(option=><option key={option}>{option}</option>)}</select></label><label className="text-[11px] font-semibold">Export format<select value={output} onChange={e=>setOutput(e.target.value as ExportFormat)} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs"><option>CSV</option><option>XLSX</option><option>PDF</option></select></label></div>{period==="Custom Date Range"&&<div className="grid grid-cols-2 gap-3"><label className="text-[11px] font-semibold">Start date<input type="date" value={start} onChange={e=>setStart(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label><label className="text-[11px] font-semibold">End date<input type="date" value={end} onChange={e=>setEnd(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label></div>}{(generationReport.kind==="driving"||generationReport.kind==="safety"||generationReport.kind==="event")&&<label className="block text-[11px] font-semibold">Event severity<select value={severity} onChange={e=>setSeverity(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs"><option>All severities</option><option>High</option><option>Medium</option><option>Low</option></select></label>}{generationReport.id.includes("overspeed")&&<label className="block text-[11px] font-semibold">Speed threshold (km/h)<input type="number" min="1" max="200" value={threshold} onChange={e=>setThreshold(Number(e.target.value))} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label>}{generationReport.kind==="trip"&&<div className="grid grid-cols-2 gap-3"><label className="text-[11px] font-semibold">Start time<input type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label><label className="text-[11px] font-semibold">End time<input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label></div>}{generationReport.kind==="video"&&<label className="block text-[11px] font-semibold">Camera channel<select value={channel} onChange={e=>setChannel(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs"><option>All channels</option><option>Front CH1</option><option>Rear CH2</option><option>Driver CH3</option><option>Cargo CH4</option></select></label>}{generationReport.kind==="fuel"&&<label className="block text-[11px] font-semibold">Fuel station<select value={station} onChange={e=>setStation(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs"><option>All stations</option><option>IndianOil</option><option>HP</option><option>Shell</option><option>Bharat</option></select></label>}{generationReport.kind==="distance"&&<label className="block text-[11px] font-semibold">Minimum distance (km)<input type="number" min="0" value={minimumDistance} onChange={e=>setMinimumDistance(Number(e.target.value))} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label>}{generationReport.kind==="passenger"&&<label className="block text-[11px] font-semibold">Minimum passenger count<input type="number" min="0" value={minimumPassengerCount} onChange={e=>setMinimumPassengerCount(Number(e.target.value))} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label>}{(generationReport.kind==="school"||generationReport.kind==="device")&&<label className="block text-[11px] font-semibold">Record status<select value={recordStatus} onChange={e=>setRecordStatus(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs"><option>All statuses</option><option>Complete</option><option>Review</option><option>Due soon</option><option>Scheduled</option></select></label>}<p className="rounded border border-blue-100 bg-blue-50/50 px-3 py-2 text-[10px] leading-4 text-blue-900">Demo records are synthetic examples only. No live telemetry, background processing or scheduled email delivery is connected.</p>{error&&<p role="alert" className="text-xs text-red-700">{error}</p>}</div><footer className="flex justify-end gap-2 border-t border-navy-200 p-4"><Button variant="outline" onClick={()=>setGenerationReport(null)}>Cancel</Button><Button onClick={generate} disabled={busy}>{busy?"Generating…":"Generate report"}</Button></footer></section></div>}
    {preview&&<div className="fixed inset-0 z-[2000] flex justify-end bg-navy-950/40"><section role="dialog" aria-modal="true" aria-label="Report preview" className="flex h-full max-h-screen w-full max-w-[680px] flex-col overflow-hidden bg-white shadow-2xl"><header className="flex items-start justify-between border-b border-navy-200 px-5 py-4"><div><h2 className="text-base font-bold">{preview.report.name}</h2><p className="mt-1 text-[11px] text-navy-600">Vehicle scope: {preview.vehicles.length?preview.vehicles.join(", "):"All authorised demo vehicles"} · {preview.start} to {preview.end}</p><p className="mt-1 text-[10px] text-navy-500">Generated {preview.generatedAt} · Simulated demo data</p></div><button aria-label="Close preview" onClick={()=>setPreview(null)}><X className="size-4"/></button></header><div className="min-h-0 flex-1 overflow-auto p-4"><div className="mb-3 grid grid-cols-3 gap-2 text-[11px]"><div className="rounded border border-navy-100 px-3 py-2"><span className="text-navy-500">Report</span><b className="mt-0.5 block">{preview.report.name}</b></div><div className="rounded border border-navy-100 px-3 py-2"><span className="text-navy-500">Vehicles selected</span><b className="mt-0.5 block">{preview.vehicles.length||DEMO_REPORT_VEHICLES.length}</b></div><div className="rounded border border-navy-100 px-3 py-2"><span className="text-navy-500">Sample rows</span><b className="mt-0.5 block">{getReportRows(preview.report,preview.vehicles,preview.start,preview.end,preview.filters).rows.length}</b></div></div><PreviewTable data={getReportRows(preview.report,preview.vehicles,preview.start,preview.end,preview.filters)}/></div><footer className="flex justify-end gap-2 border-t border-navy-200 p-3"><Button variant="outline" onClick={()=>setPreview(null)}>Close</Button><Button onClick={()=>{const rows=getReportRows(preview.report,preview.vehicles,preview.start,preview.end,preview.filters);exportReport(preview.report,rows,{vehicles:preview.vehicles,start:preview.start,end:preview.end,generatedAt:preview.generatedAt},"CSV");}}>Export CSV</Button></footer></section></div>}
    {scheduleDraft&&<div className="fixed inset-0 z-[2100] flex items-center justify-center bg-navy-950/40 p-4"><section role="dialog" aria-modal="true" aria-label="Schedule report" className="w-full max-w-lg rounded-md bg-white shadow-xl"><header className="flex items-center justify-between border-b border-navy-200 px-4 py-3"><div><h2 className="text-sm font-bold">{schedules.some(schedule=>schedule.id===scheduleDraft.id)?"Edit schedule":"Schedule report"}</h2><p className="text-[11px] text-navy-500">Scheduling is simulated locally; no background runs or emails are sent.</p></div><button aria-label="Close schedule" onClick={()=>setScheduleDraft(null)}><X className="size-4"/></button></header><div className="grid grid-cols-2 gap-3 p-4"><label className="col-span-2 text-[11px] font-semibold">Report<select value={scheduleDraft.reportId} onChange={e=>setScheduleDraft({...scheduleDraft,reportId:e.target.value})} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs">{REPORTS.map(report=><option key={report.id} value={report.id}>{report.name}</option>)}</select></label><label className="text-[11px] font-semibold">Frequency<select value={scheduleDraft.cadence} onChange={e=>setScheduleDraft({...scheduleDraft,cadence:e.target.value as Schedule["cadence"]})} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs"><option>Daily</option><option>Weekly</option><option>Monthly</option></select></label><label className="text-[11px] font-semibold">Export format<select value={scheduleDraft.format} onChange={e=>setScheduleDraft({...scheduleDraft,format:e.target.value as ExportFormat})} className="mt-1 h-9 w-full rounded border border-navy-200 bg-white px-2 text-xs"><option>CSV</option><option>XLSX</option><option>PDF</option></select></label><label className="text-[11px] font-semibold">Start date<input type="date" value={scheduleDraft.start} onChange={e=>setScheduleDraft({...scheduleDraft,start:e.target.value})} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label><label className="text-[11px] font-semibold">End date<input type="date" value={scheduleDraft.end} onChange={e=>setScheduleDraft({...scheduleDraft,end:e.target.value})} className="mt-1 h-9 w-full rounded border border-navy-200 px-2 text-xs"/></label><fieldset className="col-span-2"><legend className="mb-1 text-[11px] font-semibold">Vehicles</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{DEMO_REPORT_VEHICLES.map(vehicle=><label key={vehicle.plate} className="flex items-center gap-1.5 text-[10px]"><input type="checkbox" checked={scheduleDraft.vehicles.includes(vehicle.plate)} onChange={()=>setScheduleDraft({...scheduleDraft,vehicles:scheduleDraft.vehicles.includes(vehicle.plate)?scheduleDraft.vehicles.filter(plate=>plate!==vehicle.plate):[...scheduleDraft.vehicles,vehicle.plate]})}/>{vehicle.plate}</label>)}</div><button onClick={()=>setScheduleDraft({...scheduleDraft,vehicles:[...demoPlates]})} className="mt-1 text-[10px] text-blue-700">Select all vehicles</button><button onClick={()=>setScheduleDraft({...scheduleDraft,vehicles:[]})} className="ml-3 mt-1 text-[10px] text-navy-500">Clear for all-vehicle scope</button></fieldset><label className="col-span-2 flex items-center gap-2 text-[11px]"><input type="checkbox" checked={scheduleDraft.enabled} onChange={e=>setScheduleDraft({...scheduleDraft,enabled:e.target.checked})}/>Schedule enabled</label></div><footer className="flex justify-end gap-2 border-t border-navy-200 p-3"><Button variant="outline" onClick={()=>setScheduleDraft(null)}>Cancel</Button><Button onClick={saveSchedule}><Save className="size-3.5"/>Save schedule</Button></footer></section></div>}
  </div>;
}

function ReportBannerArtwork({category}:{category:CategoryId|"all"}) { const Icon=category==="all"?BarChart3:CATEGORY_VISUALS[category].icon; return <div aria-hidden="true" className="pointer-events-none absolute -right-4 -top-10 hidden size-52 items-center justify-center rounded-full border border-white/10 bg-white/[0.035] sm:flex"><div className="flex size-36 items-center justify-center rounded-full border border-white/10 bg-white/[0.035]"><Icon className="size-16 text-white/20"/></div><span className="absolute bottom-5 right-10 size-2 rounded-full bg-cyan-200/60"/></div>; }
function PreviewTable({data}:{data:RowSet}) {
  if (!data.rows.length) return <div className="rounded border border-dashed border-navy-200 p-10 text-center text-xs text-navy-500">No simulated records match this selected period and vehicle scope.</div>;
  return <div className="overflow-x-auto rounded border border-navy-100"><table className="w-full min-w-[600px] text-xs"><thead className="sticky top-0 bg-[#f2f5fa]"><tr>{data.headers.map(header=><th key={header} className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-semibold">{header}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{data.rows.map((row,index)=><tr key={index}>{row.map((cell,cellIndex)=><td key={cellIndex} className="whitespace-nowrap px-3 py-2 text-[11px]">{cell}</td>)}</tr>)}</tbody></table></div>;
}
