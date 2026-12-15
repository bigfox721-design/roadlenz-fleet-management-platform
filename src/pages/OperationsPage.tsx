import { useMemo, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import {
  Activity, ArrowLeft, BellRing, Bus, CalendarDays, ChevronDown,
  CircleDollarSign, Clock3, Fuel, MapPinned, RefreshCw, School, ShieldAlert,
  Sparkles, Truck, Users, Waypoints, type LucideIcon,
} from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { ALARM_EVENTS } from "@/data/fleetData";
import { GEOFENCES } from "@/data/vehicles";
import { REPORT_CATALOG } from "@/data/reportCatalog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/utils/cn";

type ModuleKey = "fuel-monitor" | "safety-operations" | "ai-management" | "school-bus" | "geofences";
type RangeKey = "today" | "last7" | "last30" | "custom";

const NAV: { key: "overview" | ModuleKey; label: string; path: string; icon: LucideIcon; count?: number }[] = [
  { key: "overview", label: "Overview", path: "/operations", icon: Activity },
  { key: "fuel-monitor", label: "Fuel Monitor", path: "/operations/fuel-monitor", icon: Fuel, count: 12 },
  { key: "safety-operations", label: "Safety Operations", path: "/operations/safety-operations", icon: ShieldAlert, count: 8 },
  { key: "ai-management", label: "AI Management", path: "/operations/ai-management", icon: Sparkles, count: 3 },
  { key: "school-bus", label: "School Bus", path: "/operations/school-bus", icon: Bus, count: 5 },
  { key: "geofences", label: "Geofences", path: "/operations/geofences", icon: MapPinned, count: 7 },
];

const MODULES: { key: ModuleKey | "reports"; title: string; description: string; count: string; icon: LucideIcon; path: string; tone: string }[] = [
  { key: "fuel-monitor", title: "Fuel Monitor", description: "Track fuel levels, refills, expenditure and anomalies.", count: "12 vehicles", icon: Fuel, path: "/operations/fuel-monitor", tone: "text-teal-700 bg-teal-50" },
  { key: "safety-operations", title: "Safety Operations", description: "Review safety events, investigate incidents and manage resolutions.", count: "8 events", icon: ShieldAlert, path: "/operations/safety-operations", tone: "text-amber-700 bg-amber-50" },
  { key: "ai-management", title: "AI Management", description: "Configure AI features, manage detection settings and review capabilities.", count: "3 configured features", icon: Sparkles, path: "/operations/ai-management", tone: "text-indigo-700 bg-indigo-50" },
  { key: "school-bus", title: "School Bus", description: "Manage schools, routes, students and attendance.", count: "5 schools", icon: Bus, path: "/operations/school-bus", tone: "text-sky-700 bg-sky-50" },
  { key: "geofences", title: "Geofences", description: "Create operational zones and monitor vehicle arrivals and departures.", count: "7 zones", icon: MapPinned, path: "/operations/geofences", tone: "text-emerald-700 bg-emerald-50" },
  { key: "reports", title: "Reports", description: "Generate operational reports and analyse vehicle data.", count: `${REPORT_CATALOG.length} reports`, icon: Waypoints, path: "/reports", tone: "text-blue-700 bg-blue-50" },
];

const RANGE_LABELS: Record<RangeKey, string> = { today: "Today", last7: "Last 7 Days", last30: "Last 30 Days", custom: "Custom Range" };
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
  const pendingActions = filteredSafety.filter((event) => !acknowledgedAlertIds.includes(event.id)).length + filteredGeofence.length;
  const fuelSpend = Math.round(24_850 * days / 7);
  const navItem = NAV.find((item) => item.key === activeModule);
  const title = navItem?.label ?? "Operations";

  const refresh = () => { setRefreshedAt(new Date()); setQuery(""); };
  const openModule = (path: string) => navigate(path);

  return <div className="flex h-full min-h-0 flex-col bg-page lg:flex-row">
    <aside className="hidden w-[218px] shrink-0 border-r border-navy-200 bg-white lg:flex lg:flex-col" aria-label="Operations navigation">
      <div className="border-b border-navy-100 px-4 py-4"><p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Fleet workspace</p><p className="mt-1 text-base font-semibold text-navy-900">Operations</p></div>
      <nav className="space-y-1 p-2.5">
        {NAV.map((item) => { const Icon = item.icon; const active = activeModule === item.key; return <NavLink key={item.key} to={item.path} end={item.key === "overview"} aria-current={active ? "page" : undefined} className={cn("flex min-h-10 items-center gap-2.5 rounded px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-500", active ? "bg-electric-50 text-electric-800" : "text-navy-700 hover:bg-navy-50 hover:text-navy-950")}><Icon className="size-4 shrink-0"/><span className="min-w-0 flex-1">{item.label}</span>{item.count!==undefined&&<span className={cn("rounded px-1.5 py-0.5 text-xs tabular-nums",active?"bg-white text-electric-800":"bg-navy-50 text-navy-500")}>{item.count}</span>}</NavLink>; })}
      </nav>
      <div className="mt-auto border-t border-navy-100 px-3 py-3 text-xs leading-4 text-navy-500">Demo workspace · no operational services connected</div>
    </aside>

    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-navy-200 bg-white px-3 py-2 lg:hidden" aria-label="Operations navigation">
        {NAV.map((item) => { const Icon = item.icon; return <NavLink key={item.key} to={item.path} end={item.key === "overview"} className={({ isActive }) => cn("flex shrink-0 items-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium", isActive ? "bg-electric-50 text-electric-800" : "text-navy-700 hover:bg-navy-50")}><Icon className="size-4"/>{item.label}</NavLink>; })}
      </nav>

      {activeModule === "overview" ? <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4 lg:p-5">
        <div className="mx-auto max-w-[1600px] space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-medium text-navy-500">Fleet / Operations</p><h1 className="text-3xl font-semibold leading-9 tracking-tight text-navy-950">Operations</h1><p className="text-sm leading-5 text-navy-600">Monitor, manage and optimise your fleet operations.</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 rounded border border-navy-300 bg-white px-2.5"><CalendarDays className="size-4 text-electric-700"/><span className="sr-only">Reporting date range</span><Select aria-label="Operations reporting date range" value={range} onChange={(event) => setRange(event.target.value as RangeKey)} className="h-9 min-w-36 border-0 px-0 text-sm focus:ring-0">{Object.entries(RANGE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select><ChevronDown className="size-4 text-navy-400"/></label>
              <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="size-4"/>Refresh</Button>
            </div>
          </header>
          {range === "custom" && <div className="flex flex-wrap items-center gap-2 rounded border border-navy-200 bg-white p-2.5"><label className="flex items-center gap-2 text-sm text-navy-700">From<input type="date" value={customFrom} max={customTo} onChange={(event) => setCustomFrom(event.target.value)} className="h-9 rounded border border-navy-300 px-2 text-sm"/></label><label className="flex items-center gap-2 text-sm text-navy-700">To<input type="date" value={customTo} min={customFrom} onChange={(event) => setCustomTo(event.target.value)} className="h-9 rounded border border-navy-300 px-2 text-sm"/></label><span className="text-xs text-navy-500">Summary range: {days} day{days===1?"":"s"}</span></div>}
          <div className="flex items-center justify-between gap-3 rounded border border-amber-200 bg-amber-50 px-3 py-2"><p className="text-xs leading-4 text-amber-900"><strong>Simulated demo snapshot.</strong> These illustrative values are not production measurements; fuel sensors, verified safety detections, attendance and operational services are not connected.</p><span className="hidden shrink-0 text-xs text-amber-800 sm:block">Refreshed {refreshedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>

          <section aria-label="Operational summary">
            <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-semibold text-navy-900">Operational Summary</h2><span className="text-xs text-navy-500">{RANGE_LABELS[range]} · demo values</span></div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              <Metric icon={CircleDollarSign} label="Fuel Spend" value={`₹${fuelSpend.toLocaleString("en-IN")}`} sub="Illustrative spend estimate" tone="text-teal-700 bg-teal-50"/>
              <Metric icon={ShieldAlert} label="Safety Events" value={filteredSafety.length} sub={`${filteredSafety.filter((e) => !acknowledgedAlertIds.includes(e.id)).length} open · demo event records`} tone="text-amber-700 bg-amber-50"/>
              <Metric icon={Bus} label="School Bus" value={filteredSchoolRoutes.length} sub="Scheduled route runs · sample data" tone="text-sky-700 bg-sky-50"/>
              <Metric icon={MapPinned} label="Geofence Alerts" value={filteredGeofence.length} sub="Sample boundary event records" tone="text-emerald-700 bg-emerald-50"/>
              <Metric icon={BellRing} label="Pending Actions" value={pendingActions} sub="Open safety + geofence samples" tone="text-blue-700 bg-blue-50"/>
            </div>
          </section>

          <section aria-label="Operations modules">
            <div className="mb-2 flex items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-navy-900">Operations Modules</h2><p className="text-xs text-navy-600">Open a workspace to review its sample records and demo controls.</p></div><span className="hidden text-xs text-navy-500 md:block">Local frontend demonstration</span></div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {MODULES.map((item) => { const Icon = item.icon; return <Card key={item.key} className="flex min-h-[154px] flex-col p-4 transition-shadow hover:shadow-md"><div className="flex items-start gap-3"><span className={cn("flex size-10 shrink-0 items-center justify-center rounded",item.tone)}><Icon className="size-5"/></span><div className="min-w-0 flex-1"><h3 className="text-base font-semibold text-navy-900">{item.title}</h3><p className="mt-1 text-sm leading-5 text-navy-600">{item.description}</p></div></div><div className="mt-auto flex items-center justify-between gap-2 pt-3"><span className="text-xs font-medium text-navy-600">{item.count} · demo</span><Button size="sm" variant="outline" onClick={() => openModule(item.path)}>Open Module<ArrowLeft className="size-3.5 rotate-180"/></Button></div></Card>; })}
            </div>
          </section>
          <div className="flex items-center justify-between border-t border-navy-200 pt-2 text-xs text-navy-500"><span>Shared fleet dataset: {vehicles.length} simulated vehicles</span><span>Snapshot refreshed {refreshedAt.toLocaleString()}</span></div>
        </div>
      </div> : <ModuleWorkspace module={activeModule} title={title} vehicles={vehicles} query={query} onQuery={setQuery} filteredSafety={filteredSafety} filteredGeofence={filteredGeofence} filteredSchoolRoutes={filteredSchoolRoutes} acknowledged={acknowledgedAlertIds} onAcknowledge={setAlertAcknowledged} aiFeatures={aiFeatures} onAiFeatures={setAiFeatures} schoolFilter={schoolFilter} onSchoolFilter={setSchoolFilter} zoneFilter={zoneFilter} onZoneFilter={setZoneFilter} fuelFilter={fuelFilter} onFuelFilter={setFuelFilter} onBack={() => navigate("/operations")} refreshedAt={refreshedAt} onRefresh={() => setRefreshedAt(new Date())}/>}
    </main>
  </div>;
}

function Metric({ icon: Icon, label, value, sub, tone }: { icon: LucideIcon; label: string; value: string | number; sub: string; tone: string }) {
  return <Card className="flex min-h-[108px] items-center gap-3 p-3"><span className={cn("flex size-9 shrink-0 items-center justify-center rounded",tone)}><Icon className="size-4"/></span><div className="min-w-0"><p className="text-xs font-medium text-navy-600">{label}</p><p className="mt-0.5 text-xl font-semibold leading-6 tabular-nums text-navy-950">{value}</p><p className="mt-0.5 text-xs leading-4 text-navy-500">{sub}</p></div></Card>;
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

    {module === "fuel-monitor" && <section className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><InfoStat label="Vehicles in sample" value="12" hint="Shared fleet records" icon={Truck}/><InfoStat label="Spend estimate" value="₹24,850" hint="Illustrative, not a transaction total" icon={CircleDollarSign}/><InfoStat label="Fuel anomalies" value="Unavailable" hint="No connected sensor history" icon={Fuel}/></div><Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-200 p-3"><h2 className="text-lg font-semibold text-navy-900">Demo fleet sample</h2><Input value={fuelFilter} onChange={(event) => onFuelFilter(event.target.value)} placeholder="Filter vehicle, driver or company" aria-label="Filter fuel demo vehicles" className="h-9 w-full sm:max-w-xs"/></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-navy-50 text-xs font-semibold uppercase text-navy-600"><tr>{["Registration","Company","Driver","Demo fuel field","Data note"].map((x) => <th key={x} className="px-3 py-2.5">{x}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{visibleVehicles.map((vehicle) => <tr key={vehicle.plate}><td className="px-3 py-2.5 font-semibold">{vehicle.plate}</td><td className="px-3 py-2.5">{vehicle.company}</td><td className="px-3 py-2.5">{vehicle.driver}</td><td className="px-3 py-2.5">{vehicle.fuel}%</td><td className="px-3 py-2.5 text-navy-500">Simulated fleet attribute, not sensor telemetry</td></tr>)}</tbody></table>{visibleVehicles.length===0&&<Empty message="No matching vehicles."/>}</div></Card></section>}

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
