import { useMemo, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import {
  Activity, AlertTriangle, ArrowLeft, BellRing, Bus, CalendarDays, ChevronDown, Info,
  CircleDollarSign, Clock3, Fuel, MapPinned, RefreshCw, School, ShieldAlert,
  Sparkles, Truck, Users, Waypoints, type LucideIcon,
} from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { ALARM_EVENTS } from "@/data/fleetData";
import { GEOFENCES } from "@/data/vehicles";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/utils/cn";

type ModuleKey = "fuel-monitor" | "safety-operations" | "ai-management" | "school-bus" | "geofences";
type RangeKey = "today" | "last7" | "last30" | "custom";

const NAV: { key: "overview" | ModuleKey; label: string; path: string; icon: LucideIcon; width: string; count?: number }[] = [
  { key: "overview", label: "Overview", path: "/operations", icon: Activity, width: "w-[157px]" },
  { key: "fuel-monitor", label: "Fuel Monitor", path: "/operations/fuel-monitor", icon: Fuel, width: "w-[153px]", count: 12 },
  { key: "safety-operations", label: "Safety Operations", path: "/operations/safety-operations", icon: ShieldAlert, width: "w-[181px]", count: 8 },
  { key: "ai-management", label: "AI Management", path: "/operations/ai-management", icon: Sparkles, width: "w-[178px]", count: 3 },
  { key: "school-bus", label: "School Bus", path: "/operations/school-bus", icon: Bus, width: "w-[145px]", count: 5 },
  { key: "geofences", label: "Geofences", path: "/operations/geofences", icon: MapPinned, width: "w-[142px]", count: 7 },
];

const MODULES: { key: ModuleKey; title: string; description: string; count: string; icon: LucideIcon; path: string; tone: string }[] = [
  { key: "fuel-monitor", title: "Fuel Monitor", description: "Track fuel levels, refills, expenditure and anomalies.", count: "12 vehicles", icon: Fuel, path: "/operations/fuel-monitor", tone: "text-teal-700 bg-teal-50" },
  { key: "safety-operations", title: "Safety Operations", description: "Review safety events, investigate incidents and manage resolutions.", count: "8 events", icon: ShieldAlert, path: "/operations/safety-operations", tone: "text-amber-700 bg-amber-50" },
  { key: "ai-management", title: "AI Management", description: "Configure AI features, manage detection settings and review capabilities.", count: "3 configured features", icon: Sparkles, path: "/operations/ai-management", tone: "text-indigo-700 bg-indigo-50" },
  { key: "school-bus", title: "School Bus", description: "Manage schools, routes, students and attendance.", count: "5 schools", icon: Bus, path: "/operations/school-bus", tone: "text-sky-700 bg-sky-50" },
  { key: "geofences", title: "Geofences", description: "Create operational zones and monitor vehicle arrivals and departures.", count: "7 zones", icon: MapPinned, path: "/operations/geofences", tone: "text-emerald-700 bg-emerald-50" },
];

const RANGE_LABELS: Record<RangeKey, string> = { today: "Today", last7: "Last 7 Days", last30: "Last 30 Days", custom: "Custom Range" };
const formatINR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const ANCHOR = Date.now();
const makeTime = (hoursAgo: number) => new Date(ANCHOR - hoursAgo * 3_600_000).toISOString();
const SAFETY_EVENTS = [
  ...ALARM_EVENTS.map((event) => ({ ...event, source: "Shared demo alert" })),
  { id: "OPS-SAFETY-DEMO-05", plate: "TN05KL7788", type: "Lane departure (demo)", time: makeTime(0.3), location: "Guindy", priority: "Medium" as const, source: "Scenario sample" },
  { id: "OPS-SAFETY-DEMO-06", plate: "TN08PQ2234", type: "Driver fatigue (demo)", time: makeTime(0.7), location: "OMR", priority: "High" as const, source: "Scenario sample" },
  { id: "OPS-SAFETY-DEMO-07", plate: "TN11RS9012", type: "Harsh cornering (demo)", time: makeTime(25), location: "Tambaram", priority: "Info" as const, source: "Scenario sample" },
  { id: "OPS-SAFETY-DEMO-08", plate: "TN03UV4401", type: "Following distance (demo)", time: makeTime(96), location: "Velachery", priority: "Medium" as const, source: "Scenario sample" },
];
const GEOFENCE_ALERTS = [
  { id: "GEO-DEMO-01", zone: "Guindy Depot", plate: "TN04GH3456", type: "Exit", time: makeTime(0.4) },
  { id: "GEO-DEMO-02", zone: "Tambaram Service Hub", plate: "TN07MN5678", type: "Entry", time: makeTime(1.2) },
  { id: "GEO-DEMO-03", zone: "Anna Nagar Yard", plate: "TN09DC4016", type: "Exit", time: makeTime(5) },
  { id: "GEO-DEMO-04", zone: "OMR Operations Zone", plate: "TN10AB1234", type: "Entry", time: makeTime(12) },
  { id: "GEO-DEMO-05", zone: "Guindy Depot", plate: "TN06JK3310", type: "Entry", time: makeTime(48) },
  { id: "GEO-DEMO-06", zone: "Tambaram Service Hub", plate: "TN02CD7743", type: "Exit", time: makeTime(120) },
];
const SCHOOL_SITES = ["Velachery Public School", "Guindy Matriculation", "Anna Nagar Academy", "Tambaram Model School", "OMR Learning Campus"];
const SCHOOL_ROUTES = Array.from({ length: 12 }, (_, i) => ({ id: `SCH-ROUTE-${String(i + 1).padStart(2, "0")}`, school: SCHOOL_SITES[i % SCHOOL_SITES.length], route: `Demo route ${String(i + 1).padStart(2, "0")}`, time: makeTime([0.5, 1.5, 3, 6, 10, 22, 30, 42, 54, 76, 96, 130][i]) }));
const OPERATIONS_ZONES = [
  ...GEOFENCES.map((g) => ({ id: g.id, name: g.name, latitude: g.lat, longitude: g.lng, radius: g.radiusM, mapBacked: true })),
  { id: "gf-demo-omr", name: "OMR Operations Zone", latitude: 12.91, longitude: 80.23, radius: 750, mapBacked: false },
  { id: "gf-demo-port", name: "Chennai Port Sample Zone", latitude: 13.10, longitude: 80.29, radius: 900, mapBacked: false },
  { id: "gf-demo-ambattur", name: "Ambattur Sample Yard", latitude: 13.11, longitude: 80.16, radius: 800, mapBacked: false },
  { id: "gf-demo-shol", name: "Sholinganallur Sample Hub", latitude: 12.90, longitude: 80.23, radius: 700, mapBacked: false },
];

function startOfDay(date: Date) { const d = new Date(date); d.setHours(0, 0, 0, 0); return d; }
function isoDate(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function timeInside(value: string, start: Date, end: Date) { const t = Date.parse(value); return t >= start.getTime() && t <= end.getTime(); }
function fmtTime(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }

export function OperationsPage() {
  const { module } = useParams<{ module?: string }>();
  const activeModule = NAV.some((item) => item.key === module) ? (module as "overview" | ModuleKey) : "overview";
  const { vehicles, acknowledgedAlertIds, setAlertAcknowledged } = useFleet();
  const navigate = useNavigate();
  const [range, setRange] = useState<RangeKey>("last7");
  const [customFrom, setCustomFrom] = useState(() => isoDate(new Date(Date.now() - 6 * 86_400_000)));
  const [customTo, setCustomTo] = useState(() => isoDate(new Date()));
  const [refreshedAt, setRefreshedAt] = useState(() => new Date());
  const [query, setQuery] = useState("");
  const [aiFeatures, setAiFeatures] = useState([true, true, true]);
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [zoneFilter, setZoneFilter] = useState("all");
  const [fuelFilter, setFuelFilter] = useState("");

  const { start, end, days } = useMemo(() => {
    const now = new Date(); const today = startOfDay(now); let first = new Date(today); let last = new Date(now);
    if (range === "last7") first.setDate(first.getDate() - 6);
    if (range === "last30") first.setDate(first.getDate() - 29);
    if (range === "custom") { first = new Date(`${customFrom}T00:00:00`); last = new Date(`${customTo}T23:59:59.999`); }
    return { start: first, end: last, days: Math.max(1, Math.floor((last.getTime() - first.getTime()) / 86_400_000) + 1) };
  }, [range, customFrom, customTo]);

  const filteredSafety = useMemo(() => SAFETY_EVENTS.filter((event) => timeInside(event.time, start, end)), [start, end]);
  const filteredGeofence = useMemo(() => GEOFENCE_ALERTS.filter((event) => timeInside(event.time, start, end)), [start, end]);
  const filteredSchoolRoutes = useMemo(() => SCHOOL_ROUTES.filter((route) => timeInside(route.time, start, end)), [start, end]);
  // Overview cards use the approved demo snapshot; module workspaces remain date-filtered.
  const fuelSpend = 24_850;
  const navItem = NAV.find((item) => item.key === activeModule);
  const title = navItem?.label ?? "Operations";

  const refresh = () => { setRefreshedAt(new Date()); setQuery(""); };
  const openModule = (path: string) => navigate(path);

  const attentionRows = [
    ...filteredSafety.slice(0, 3).map((event) => ({
      id: event.id,
      priority: event.priority === "Info" ? "Low" : event.priority,
      item: `Safety event: ${event.type}`,
      vehicle: event.plate,
      time: event.time,
      status: acknowledgedAlertIds.includes(event.id) ? "Resolved" : "Open",
      path: "/operations/safety-operations",
    })),
    ...filteredGeofence.slice(0, 2).map((event) => ({
      id: event.id,
      priority: "—",
      item: `${event.type} \u2014 ${event.zone}`,
      vehicle: event.plate,
      time: event.time,
      status: "Pending",
      path: "/operations/geofences",
    })),
  ].slice(0, 5);
  const activityCounts: Record<ModuleKey, string> = {
    "fuel-monitor": `${vehicles.length} vehicles`,
    "safety-operations": `${filteredSafety.length} events`,
    "ai-management": `${aiFeatures.filter(Boolean).length} enabled features`,
    "school-bus": `${filteredSchoolRoutes.length} route runs`,
    geofences: `${filteredGeofence.length} alerts`,
  };

  return <div className="h-full min-h-0 overflow-y-auto bg-[#f4f7fc] text-navy-900 scroll-thin">
    <main className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-4 py-3 xl:px-6">
      {activeModule === "overview" ? <div className="space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-navy-500">Fleet / Operations</p>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" aria-label="Go back to previous page" title="Back" onClick={() => navigate(-1)} className="flex size-7 shrink-0 items-center justify-center rounded-md border border-navy-200 bg-white text-navy-700 transition-colors hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"><ArrowLeft className="size-4"/></button>
              <h1 className="text-xl font-semibold leading-6 tracking-tight text-navy-900">Operations Overview</h1>
            </div>
            <p className="text-xs leading-4 text-navy-600">Monitor operational performance, exceptions and pending actions.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-9 items-center gap-2 rounded-md border border-navy-200 bg-white px-2.5 text-xs text-navy-700 shadow-sm"><CalendarDays className="size-3.5 shrink-0 text-blue-700"/><span className="sr-only">Reporting date range</span><Select aria-label="Operations reporting date range" value={range} onChange={(event) => setRange(event.target.value as RangeKey)} className="h-8 min-w-36 border-0 px-0 text-xs focus:ring-0">{Object.entries(RANGE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select><ChevronDown className="size-3.5 text-navy-400"/></label>
            <Button variant="outline" size="sm" onClick={refresh} className="h-9"><RefreshCw className="size-3.5"/>Refresh</Button>
          </div>
        </header>

        <nav aria-label="Operations module navigation" className="flex gap-4 overflow-x-auto pt-3 pb-0.5 scroll-thin">
          {NAV.map((item) => { const Icon = item.icon; return <NavLink key={item.key} to={item.path} end={item.key === "overview"} className={({ isActive }) => cn("flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border text-[13px] font-medium transition-colors", item.width, isActive ? "border-blue-600 bg-blue-600 text-white shadow-sm" : "border-navy-200 bg-white text-navy-700 hover:border-blue-300 hover:bg-blue-50") }><Icon className="size-5"/>{item.label}</NavLink>; })}
        </nav>

        {range === "custom" && <div className="flex flex-wrap items-center gap-2 rounded-md border border-navy-200 bg-white px-3 py-2"><label className="flex items-center gap-2 text-xs text-navy-700">From<Input type="date" value={customFrom} max={customTo} onChange={(event) => setCustomFrom(event.target.value)} className="h-8 w-36"/></label><label className="flex items-center gap-2 text-xs text-navy-700">To<Input type="date" value={customTo} min={customFrom} onChange={(event) => setCustomTo(event.target.value)} className="h-8 w-36"/></label><span className="text-[10px] text-navy-500">{days} day{days === 1 ? "" : "s"} selected</span></div>}

        <div role="note" className="flex min-h-10 items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] text-blue-900"><Info className="size-4 shrink-0 text-blue-700"/>This is a demo snapshot of operational data. Not connected to production services.</div>

        <section aria-label="Operational summary" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Metric icon={CircleDollarSign} label="Fuel Spend" value={formatINR.format(fuelSpend)} sub="Demo spend estimate" tone="text-blue-700 bg-blue-50"/>
          <Metric icon={ShieldAlert} label="Safety Events" value={8} sub="Demo snapshot" tone="text-amber-700 bg-amber-50"/>
          <Metric icon={Bus} label="School Bus Operations" value={12} sub="Active sample routes" tone="text-blue-700 bg-blue-50"/>
          <Metric icon={MapPinned} label="Geofence Alerts" value={6} sub="Boundary event samples" tone="text-emerald-700 bg-emerald-50"/>
          <Metric icon={BellRing} label="Pending Actions" value={14} sub="Demo items to review" tone="text-indigo-700 bg-indigo-50"/>
        </section>

        <section aria-labelledby="operations-attention-title" className="overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-navy-100 px-3 py-2.5"><div className="flex items-center gap-2"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700"><AlertTriangle className="size-4"/></span><div><h2 id="operations-attention-title" className="text-sm font-semibold leading-5 text-navy-900">Operational Attention</h2><p className="text-[10px] text-navy-500">Priority items that need your attention.</p></div></div><button type="button" onClick={() => openModule("/operations/safety-operations")} className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900">View All<ArrowLeft className="size-3.5 rotate-180"/></button></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-[#f0f4fa] text-[10px] font-semibold text-navy-700"><tr>{["Priority", "Operational Item", "Vehicle / Reference", "Reported", "Status", "Action"].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">
            {attentionRows.map((event) => <tr key={event.id} className="h-9 hover:bg-[#f8faff]"><td className="whitespace-nowrap px-3 py-1.5"><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", event.priority === "High" ? "bg-rose-50 text-rose-700" : event.priority === "Medium" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700")}>{event.priority}</span></td><td className="px-3 py-1.5 font-medium text-navy-900">{event.item}</td><td className="px-3 py-1.5 font-mono text-[11px] text-navy-700">{event.vehicle}</td><td className="whitespace-nowrap px-3 py-1.5 text-[11px] tabular-nums text-navy-600">{fmtTime(event.time)}</td><td className="whitespace-nowrap px-3 py-1.5"><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", event.status === "Resolved" ? "bg-emerald-50 text-emerald-700" : event.status === "Pending" ? "bg-blue-50 text-blue-700" : "bg-rose-50 text-rose-700")}>{event.status}</span></td><td className="px-3 py-1.5"><Button size="xs" variant="outline" onClick={() => openModule(event.path)}>{event.status === "Resolved" ? "View" : "Review"}</Button></td></tr>)}
            {attentionRows.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-xs text-navy-500">No safety or geofence events match this date range.</td></tr>}
          </tbody></table></div>
        </section>

        <section aria-labelledby="module-activity-title" className="rounded-md border border-navy-200 bg-white px-2.5 pt-1.5 pb-2.5 shadow-sm">
          <div className="mb-2 flex items-center gap-2 px-1"><Activity className="size-4 text-blue-700"/><div><h2 id="module-activity-title" className="text-sm font-semibold text-navy-900">Module Activity</h2><p className="text-[10px] text-navy-500">Recent activity across operations modules.</p></div></div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">{MODULES.map((item) => { const Icon = item.icon; return <NavLink key={item.key} to={item.path} className="flex min-h-[72px] min-w-0 items-center gap-2 rounded-md border border-navy-200 bg-white px-2.5 py-2 transition-colors hover:border-blue-300 hover:bg-blue-50/40"><span className={cn("flex size-9 shrink-0 items-center justify-center rounded-md", item.tone)}><Icon className="size-4"/></span><span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-navy-900">{item.title}</span><span className="block truncate text-[10px] text-navy-600">{activityCounts[item.key]}</span><span className="mt-0.5 block text-[10px] font-medium text-blue-700">View Details →</span></span></NavLink>; })}</div>
        </section>
        <div className="flex items-center justify-end border-t border-navy-200 pt-1 text-[10px] text-navy-500"><span>Demo workspace · refreshed {refreshedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
      </div> : <>
        <div className="flex shrink-0 gap-4 overflow-x-auto border-b border-navy-200 bg-white px-4 py-2 scroll-thin" aria-label="Operations module navigation">
          {NAV.map((item) => { const Icon = item.icon; return <NavLink key={item.key} to={item.path} end={item.key === "overview"} className={({ isActive }) => cn("flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border text-[13px] font-medium transition-colors", item.width, isActive ? "border-blue-600 bg-blue-600 text-white shadow-sm" : "border-navy-200 bg-white text-navy-700 hover:border-blue-300 hover:bg-blue-50") }><Icon className="size-5"/>{item.label}</NavLink>; })}
        </div>
        <ModuleWorkspace module={activeModule as ModuleKey} title={title} vehicles={vehicles} query={query} onQuery={setQuery} filteredSafety={filteredSafety} filteredGeofence={filteredGeofence} filteredSchoolRoutes={filteredSchoolRoutes} acknowledged={acknowledgedAlertIds} onAcknowledge={setAlertAcknowledged} aiFeatures={aiFeatures} onAiFeatures={setAiFeatures} schoolFilter={schoolFilter} onSchoolFilter={setSchoolFilter} zoneFilter={zoneFilter} onZoneFilter={setZoneFilter} fuelFilter={fuelFilter} onFuelFilter={setFuelFilter} onBack={() => navigate("/operations")} refreshedAt={refreshedAt} onRefresh={() => setRefreshedAt(new Date())}/>
      </>}
    </main>
  </div>;
}

function Metric({ icon: Icon, label, value, sub, tone }: { icon: LucideIcon; label: string; value: string | number; sub: string; tone: string }) {
  return <Card className="flex min-h-[88px] min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2"><span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full",tone)}><Icon className="size-4"/></span><div className="min-w-0"><p className="truncate text-xs font-medium text-navy-600">{label}</p><p className="mt-0.5 text-2xl font-semibold leading-7 tabular-nums text-navy-950">{value}</p><p className="truncate text-[11px] leading-4 text-navy-500">{sub}</p></div></Card>;
}

function ModuleWorkspace({ module, title, vehicles, query, onQuery, filteredSafety, filteredGeofence, filteredSchoolRoutes, acknowledged, onAcknowledge, aiFeatures, onAiFeatures, schoolFilter, onSchoolFilter, zoneFilter, onZoneFilter, fuelFilter, onFuelFilter, onBack, refreshedAt, onRefresh }: {
  module: ModuleKey; title: string; vehicles: ReturnType<typeof useFleet>["vehicles"]; query: string; onQuery: (value: string) => void; filteredSafety: typeof SAFETY_EVENTS; filteredGeofence: typeof GEOFENCE_ALERTS; filteredSchoolRoutes: typeof SCHOOL_ROUTES; acknowledged: string[]; onAcknowledge: (id: string, done: boolean) => void; aiFeatures: boolean[]; onAiFeatures: (value: boolean[]) => void; schoolFilter: string; onSchoolFilter: (value: string) => void; zoneFilter: string; onZoneFilter: (value: string) => void; fuelFilter: string; onFuelFilter: (value: string) => void; onBack: () => void; refreshedAt: Date; onRefresh: () => void;
}) {
  const titleText = title;
  const sectionDescription: Record<ModuleKey, string> = {
    "fuel-monitor": "Shared simulated fleet values for demonstration only; no fuel sensor, refill or finance service is connected.",
    "safety-operations": "Shared alert records plus clearly marked scenario samples; no AI detections or incident service is connected.",
    "ai-management": "Local interface controls only. Feature settings are not sent to or applied by an AI service.",
    "school-bus": "Sample school and route records only. No student records, verified attendance or school platform is connected.",
    geofences: "Three configured demo boundaries are shared with the fleet map. Four additional sample zones on this page are not map-backed.",
  };
  const visibleVehicles = vehicles.filter((vehicle) => !fuelFilter || `${vehicle.plate} ${vehicle.driver} ${vehicle.company}`.toLowerCase().includes(fuelFilter.toLowerCase())).slice(0, 12);
  const visibleSafety = filteredSafety.filter((event) => !query || `${event.plate} ${event.type} ${event.location}`.toLowerCase().includes(query.toLowerCase()));
  const visibleSchools = SCHOOL_SITES.filter((school) => schoolFilter === "all" || school === schoolFilter);
  const visibleZones = OPERATIONS_ZONES.filter((zone) => zoneFilter === "all" || zone.id === zoneFilter);

  return <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4 lg:p-5"><div className="mx-auto max-w-[1500px] space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><button type="button" onClick={onBack} className="mb-1 inline-flex items-center gap-1 text-sm font-medium text-electric-700 hover:text-electric-900"><ArrowLeft className="size-4"/>Operations overview</button><p className="text-xs font-medium text-navy-500">Operations / {titleText}</p><h1 className="text-2xl font-semibold leading-8 text-navy-950">{titleText}</h1></div><div className="flex items-center gap-2"><span className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">Demo module</span><Button variant="outline" size="sm" onClick={onRefresh}><RefreshCw className="size-4"/>Refresh</Button></div></div>
    <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2"><Activity className="mt-0.5 size-4 shrink-0 text-amber-700"/><p className="text-sm leading-5 text-amber-950">{sectionDescription[module]}</p><span className="ml-auto hidden shrink-0 text-xs text-amber-800 sm:block">Updated {refreshedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>

    {module === "fuel-monitor" && <section className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><InfoStat label="Vehicles in sample" value="12" hint="Shared fleet records" icon={Truck}/><InfoStat label="Spend estimate" value={formatINR.format(24_850)} hint="Illustrative, not a transaction total" icon={CircleDollarSign}/><InfoStat label="Fuel anomalies" value="Unavailable" hint="No connected sensor history" icon={Fuel}/></div><Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-200 p-3"><h2 className="text-lg font-semibold text-navy-900">Demo fleet sample</h2><Input value={fuelFilter} onChange={(event) => onFuelFilter(event.target.value)} placeholder="Filter vehicle, driver or company" aria-label="Filter fuel demo vehicles" className="h-9 w-full sm:max-w-xs"/></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-navy-50 text-xs font-semibold uppercase text-navy-600"><tr>{["Registration","Company","Driver","Demo fuel field","Data note"].map((x) => <th key={x} className="px-3 py-2.5">{x}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{visibleVehicles.map((vehicle) => <tr key={vehicle.plate}><td className="px-3 py-2.5 font-semibold">{vehicle.plate}</td><td className="px-3 py-2.5">{vehicle.company}</td><td className="px-3 py-2.5">{vehicle.driver}</td><td className="px-3 py-2.5">{vehicle.fuel}%</td><td className="px-3 py-2.5 text-navy-500">Simulated fleet attribute, not sensor telemetry</td></tr>)}</tbody></table>{visibleVehicles.length===0&&<Empty message="No matching vehicles."/>}</div></Card></section>}

    {module === "safety-operations" && <section className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><InfoStat label="Events in selected range" value={filteredSafety.length} hint="Shared alerts + scenario samples" icon={ShieldAlert}/><InfoStat label="Open events" value={filteredSafety.filter((event) => !acknowledged.includes(event.id)).length} hint="Acknowledgements saved in this browser" icon={BellRing}/><InfoStat label="Urgent samples" value={filteredSafety.filter((event) => event.priority === "High").length} hint="Demo priority only" icon={Clock3}/></div><Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-200 p-3"><h2 className="text-lg font-semibold text-navy-900">Safety event queue</h2><Input value={query} onChange={(event) => onQuery(event.target.value)} placeholder="Search event or vehicle" aria-label="Search safety events" className="h-9 w-full sm:max-w-xs"/></div><div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-navy-50 text-xs font-semibold uppercase text-navy-600"><tr>{["Event","Vehicle","Location","Time","Source","Status","Action"].map((x) => <th key={x} className="px-3 py-2.5">{x}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{visibleSafety.map((event) => <tr key={event.id}><td className="px-3 py-2.5 font-medium">{event.type}</td><td className="px-3 py-2.5">{event.plate}</td><td className="px-3 py-2.5">{event.location}</td><td className="px-3 py-2.5 whitespace-nowrap">{fmtTime(event.time)}</td><td className="px-3 py-2.5 text-navy-500">{event.source}</td><td className="px-3 py-2.5">{acknowledged.includes(event.id) ? "Acknowledged · local" : "Open · demo"}</td><td className="px-3 py-2.5"><Button size="sm" variant="outline" onClick={() => onAcknowledge(event.id, !acknowledged.includes(event.id))}>{acknowledged.includes(event.id) ? "Reopen" : "Acknowledge"}</Button></td></tr>)}</tbody></table>{visibleSafety.length===0&&<Empty message="No safety records match this range or search."/>}</div></Card></section>}

    {module === "ai-management" && <section className="space-y-3"><div className="grid gap-3 sm:grid-cols-3">{["Driver monitoring", "Road hazard detection", "Camera event review"].map((name, index) => <Card key={name} className="flex items-center gap-3 p-4"><span className="flex size-9 items-center justify-center rounded bg-indigo-50 text-indigo-700"><Sparkles className="size-4"/></span><div className="min-w-0 flex-1"><h2 className="text-base font-semibold text-navy-900">{name}</h2><p className="text-xs text-navy-500">Demo feature · no inference service</p></div><button type="button" role="switch" aria-checked={aiFeatures[index]} aria-label={`Toggle ${name} demo setting`} onClick={() => onAiFeatures(aiFeatures.map((value, i) => i === index ? !value : value))} className={cn("relative h-6 w-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-500",aiFeatures[index]?"bg-electric-600":"bg-navy-300")}><span className={cn("absolute top-1 size-4 rounded-full bg-white transition-transform",aiFeatures[index]?"left-6":"left-1")}/></button></Card>)}</div><Card className="p-4"><h2 className="text-lg font-semibold text-navy-900">Configuration scope</h2><p className="mt-1 text-sm leading-5 text-navy-600">Switches above are saved only in this page session. They do not configure cameras, trigger detection, or change the simulated event feed.</p></Card></section>}

    {module === "school-bus" && <section className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><InfoStat label="Demo schools" value="5" hint="Sample site list" icon={School}/><InfoStat label="Route runs in range" value={filteredSchoolRoutes.length} hint="12 sample runs in last 7 days" icon={Bus}/><InfoStat label="Attendance records" value="Unavailable" hint="No student or attendance data loaded" icon={Users}/></div><Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-200 p-3"><h2 className="text-lg font-semibold text-navy-900">School directory</h2><Select aria-label="Filter schools" value={schoolFilter} onChange={(event) => onSchoolFilter(event.target.value)} className="h-9 w-full sm:max-w-xs"><option value="all">All demo schools</option>{SCHOOL_SITES.map((school) => <option key={school}>{school}</option>)}</Select></div><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-navy-50 text-xs font-semibold uppercase text-navy-600"><tr><th className="px-3 py-2.5">School</th><th className="px-3 py-2.5">Sample route runs</th><th className="px-3 py-2.5">Attendance</th><th className="px-3 py-2.5">Data status</th></tr></thead><tbody className="divide-y divide-navy-100">{visibleSchools.map((school) => <tr key={school}><td className="px-3 py-2.5 font-medium">{school}</td><td className="px-3 py-2.5">{filteredSchoolRoutes.filter((route) => route.school === school).length}</td><td className="px-3 py-2.5">Not available</td><td className="px-3 py-2.5 text-navy-500">Scenario samples only</td></tr>)}</tbody></table></div></Card></section>}

    {module === "geofences" && <section className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><InfoStat label="Zones in workspace" value="7" hint="3 shared map zones + 4 page samples" icon={MapPinned}/><InfoStat label="Alerts in range" value={filteredGeofence.length} hint="Illustrative boundary events" icon={BellRing}/><InfoStat label="Map-backed zones" value={GEOFENCES.length} hint="Available in existing fleet map" icon={Waypoints}/></div><Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-200 p-3"><h2 className="text-lg font-semibold text-navy-900">Zone register</h2><Select aria-label="Filter geofences" value={zoneFilter} onChange={(event) => onZoneFilter(event.target.value)} className="h-9 w-full sm:max-w-xs"><option value="all">All zones</option>{OPERATIONS_ZONES.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}</Select></div><div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-navy-50 text-xs font-semibold uppercase text-navy-600"><tr>{["Zone","Centre","Radius","Map status","Recent sample alerts"].map((x) => <th key={x} className="px-3 py-2.5">{x}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{visibleZones.map((zone) => <tr key={zone.id}><td className="px-3 py-2.5 font-medium">{zone.name}</td><td className="px-3 py-2.5 tabular-nums">{zone.latitude.toFixed(4)}, {zone.longitude.toFixed(4)}</td><td className="px-3 py-2.5">{zone.radius} m</td><td className="px-3 py-2.5">{zone.mapBacked ? "Shared simulated map zone" : "Page sample · not on fleet map"}</td><td className="px-3 py-2.5">{GEOFENCE_ALERTS.filter((event) => event.zone.includes(zone.id === "gf-guindy" ? "Guindy" : zone.id === "gf-tambaram" ? "Tambaram" : zone.id === "gf-annanagar" ? "Anna Nagar" : zone.name)).length}</td></tr>)}</tbody></table></div></Card></section>}

    <div className="flex items-center justify-between border-t border-navy-200 pt-2 text-xs text-navy-500"><span>Simulation only · connected service not configured</span><span>Refresh timestamp: {refreshedAt.toLocaleString()}</span></div>
  </div></div>;
}

function InfoStat({ label, value, hint, icon: Icon }: { label: string; value: string | number; hint: string; icon: LucideIcon }) {
  return <Card className="flex items-center gap-3 p-3"><span className="flex size-9 items-center justify-center rounded bg-navy-50 text-electric-700"><Icon className="size-4"/></span><div><p className="text-xs text-navy-500">{label}</p><p className="text-lg font-semibold text-navy-900">{value}</p><p className="text-xs text-navy-500">{hint}</p></div></Card>;
}
function Empty({ message }: { message: string }) { return <p className="px-4 py-10 text-center text-sm text-navy-500">{message}</p>; }
