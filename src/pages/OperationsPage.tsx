import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Activity, Cpu, MapPin, BusFront, LayoutDashboard, ArrowRight, CalendarDays, RefreshCw, Info, ChevronRight, ClipboardCheck, AlertTriangle, Fuel, ShieldCheck } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { GEOFENCES, COMPANIES, SIM_NOW_ISO, SIM_NOW_MS } from "@/data/vehicles";
import { ALARM_EVENTS, DATE_RANGE_OPTIONS } from "@/data/fleetData";
import { fmtInt } from "@/lib/format";
import type { CompanyName } from "@/types/fleet";
import { cn } from "@/utils/cn";

function SimpleTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full text-xs">
      <thead><tr className="border-b border-navy-200 text-left text-[10px] font-semibold uppercase tracking-wide text-navy-500">{head.map((h) => <th key={h} className="px-3 py-1.5 font-semibold">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-navy-100">{rows.map((r, i) => <tr key={i} className="hover:bg-navy-50">{r.map((c, j) => <td key={j} className="px-3 py-1.5 tabular-nums text-navy-800">{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

/* ---------- Operations ---------- */

const OPERATIONS_SNAPSHOT = {
  fuelSpend: "₹24,850",
  safetyEvents: 8,
  schoolOperations: 12,
  geofenceAlerts: 6,
  pendingActions: 14,
};

const OPERATION_MODULES = [
  { label: "Overview", icon: LayoutDashboard, to: "/operations", width: "w-[157px]" },
  { label: "Fuel Monitor", icon: Fuel, to: "/reports?report=fuel-consumption", width: "w-[153px]" },
  { label: "Safety Operations", icon: ShieldCheck, to: "/reports?report=harsh-braking", width: "w-[181px]" },
  { label: "AI Management", icon: Cpu, to: "/reports?report=adas-summary", width: "w-[178px]" },
  { label: "School Bus", icon: BusFront, to: "/reports?report=school-summary", width: "w-[145px]" },
  { label: "Geofences", icon: MapPin, to: "/operations#geofences", width: "w-[142px]" },
];

const OPERATIONS_CARDS = [
  { title: "Fuel Monitor", stat: "3 New Alerts", icon: Fuel, to: "/reports?report=fuel-consumption", tone: "blue" },
  { title: "Safety Operations", stat: "2 Events", icon: ShieldCheck, to: "/reports?report=harsh-braking", tone: "amber" },
  { title: "AI Management", stat: "1 Insight", icon: Cpu, to: "/reports?report=adas-summary", tone: "violet" },
  { title: "School Bus", stat: "0 Exceptions", icon: BusFront, to: "/reports?report=school-summary", tone: "green" },
  { title: "Geofences", stat: "1 Alert", icon: MapPin, to: "/operations#geofences", tone: "violet" },
];

export function OperationsPage() {
  const { vehicles, selectVehicle } = useFleet();
  const navigate = useNavigate();
  const location = useLocation();
  const [range, setRange] = useState<(typeof DATE_RANGE_OPTIONS)[number]>("Last 7 Days");
  const [refreshedAt, setRefreshedAt] = useState("");

  useEffect(() => {
    if (location.hash === "#geofences") {
      document.getElementById("geofences")?.scrollIntoView({ block: "start" });
    }
  }, [location.hash]);

  const safetyEvent = ALARM_EVENTS.find((event) => event.type === "Harsh Braking") ?? ALARM_EVENTS[0];
  const geofenceEvent = ALARM_EVENTS.find((event) => event.type === "Geofence Exit") ?? ALARM_EVENTS[1];
  const fuelVehicle = [...vehicles].sort((a, b) => a.fuel - b.fuel)[0] ?? vehicles[0];
  const schoolVehicle = vehicles.find((vehicle) => /bus/i.test(vehicle.type)) ?? vehicles[1] ?? vehicles[0];
  const offlineVehicle = vehicles.find((vehicle) => vehicle.status === "offline") ?? vehicles[2] ?? vehicles[0];
  const attention = useMemo(() => [
    { id: "fuel-demo", priority: "High", title: "Fuel consumption spike", plate: fuelVehicle?.plate ?? "—", time: SIM_NOW_ISO, status: "Open", vehicle: fuelVehicle?.plate },
    { id: safetyEvent?.id ?? "safety-demo", priority: "Medium", title: `Safety event: ${safetyEvent?.type ?? "Driving event"}`, plate: safetyEvent?.plate ?? "—", time: safetyEvent?.time ?? SIM_NOW_ISO, status: "Under Review", vehicle: safetyEvent?.plate },
    { id: geofenceEvent?.id ?? "geofence-demo", priority: "Medium", title: "Geofence exit — Restricted Zone", plate: geofenceEvent?.plate ?? "—", time: geofenceEvent?.time ?? SIM_NOW_ISO, status: "Pending", vehicle: geofenceEvent?.plate },
    { id: "school-demo", priority: "Low", title: "School route deviation", plate: schoolVehicle?.plate ?? "—", time: SIM_NOW_ISO, status: "Resolved", vehicle: schoolVehicle?.plate },
    { id: "device-demo", priority: "Low", title: "Device offline > 30 min", plate: offlineVehicle?.plate ?? "—", time: offlineVehicle?.lastSeen ?? SIM_NOW_ISO, status: "Open", vehicle: offlineVehicle?.plate },
  ], [fuelVehicle, safetyEvent, geofenceEvent, schoolVehicle, offlineVehicle]);

  const filteredAttention = useMemo(() => {
    const anchor = new Date(SIM_NOW_MS);
    const from = new Date(anchor);
    const to = new Date(anchor);
    if (range === "Yesterday") { from.setDate(from.getDate() - 1); to.setDate(to.getDate() - 1); }
    else if (range === "Last 7 Days") from.setDate(from.getDate() - 6);
    else if (range === "Last 30 Days") from.setDate(from.getDate() - 29);
    else if (range === "This Month") from.setDate(1);
    from.setHours(0, 0, 0, 0);
    to.setHours(23, 59, 59, 999);
    return attention.filter((item) => {
      const timestamp = Date.parse(item.time);
      return timestamp >= from.getTime() && timestamp <= to.getTime();
    });
  }, [attention, range]);

  const reviewRecord = (plate?: string) => {
    if (plate) selectVehicle(plate, { fly: true });
    navigate("/live-fleet");
  };

  const reportedAt = (timestamp: string) => new Date(timestamp).toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true,
  });

  const isActiveModule = (to: string) => {
    if (to === "/operations") return location.pathname === "/operations" && !location.hash;
    if (to === "/operations#geofences") return location.pathname === "/operations" && location.hash === "#geofences";
    return location.pathname === "/reports" && location.search === to.slice(to.indexOf("?"));
  };

  return (
    <div className="h-full overflow-y-auto bg-[#f4f7fc] text-navy-900 scroll-thin">
      <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-4 px-4 py-3 xl:px-6">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <div className="mb-3 flex items-center gap-1.5 text-[11px] text-navy-500"><LayoutDashboard className="size-3.5"/><span>Home</span><ChevronRight className="size-3"/><span>Operations</span></div>
            <h1 className="text-[20px] font-semibold leading-6 tracking-tight text-navy-900">Operations Overview</h1>
            <p className="mt-1 text-[12px] leading-[18px] text-navy-600">Monitor operational performance, exceptions and pending actions.</p>
          </div>
          <div className="flex translate-y-1 items-center gap-3">
            <label className="flex h-10 w-[204px] items-center gap-2 rounded-md border border-navy-200 bg-white px-2.5 text-xs text-navy-700 shadow-sm"><CalendarDays className="size-4 shrink-0 text-blue-700"/><select aria-label="Operations date range" value={range} onChange={(event) => setRange(event.target.value as (typeof DATE_RANGE_OPTIONS)[number])} className="min-w-0 flex-1 bg-transparent outline-none">{DATE_RANGE_OPTIONS.map((option) => <option key={option}>{option}</option>)}</select></label>
            <button type="button" onClick={() => setRefreshedAt(new Date().toLocaleTimeString())} className="flex h-10 items-center gap-2 rounded-md border border-navy-200 bg-white px-4 text-xs font-medium shadow-sm hover:bg-navy-50"><RefreshCw className="size-3.5"/>Refresh</button>{refreshedAt && <span role="status" className="text-[10px] text-navy-500">Updated {refreshedAt}</span>}
          </div>
        </header>

        <nav aria-label="Operations modules" className="mt-px flex gap-4 overflow-x-auto pb-0.5 scroll-thin">
          {OPERATION_MODULES.map(({ label, icon: Icon, to, width }) => <Link key={label} to={to} aria-current={isActiveModule(to) ? "page" : undefined} className={cn("flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border text-[13px] font-medium transition-colors", width, isActiveModule(to) ? "border-blue-600 bg-blue-600 text-white shadow-sm" : "border-navy-200 bg-white text-navy-700 hover:border-blue-300 hover:bg-blue-50")}><Icon className="size-5"/>{label}</Link>)}
        </nav>

        <div role="note" className="-mt-[3px] flex min-h-10 items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900"><Info className="size-4 shrink-0 text-blue-600"/>This is a demo snapshot of operational data. Not connected to production services.</div>

        <section aria-label="Operational summary" className="-mt-[2px] grid min-h-[106px] grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { title: "Fuel Spend", value: OPERATIONS_SNAPSHOT.fuelSpend, sub: "↑ 5% vs previous period", icon: Fuel, tone: "blue", spark: "1,24 10,18 18,21 27,12 36,15 45,8 55,11" },
            { title: "Safety Events", value: OPERATIONS_SNAPSHOT.safetyEvents, sub: "↑ 2 new events", icon: ShieldCheck, tone: "amber", spark: "1,21 10,17 18,20 27,12 36,15 45,9 55,12" },
            { title: "School Bus Operations", value: OPERATIONS_SNAPSHOT.schoolOperations, sub: "All routes active", icon: BusFront, tone: "blue", spark: "1,20 10,17 18,18 27,12 36,16 45,8 55,10" },
            { title: "Geofence Alerts", value: OPERATIONS_SNAPSHOT.geofenceAlerts, sub: "Requires attention", icon: MapPin, tone: "green", spark: "1,23 10,18 18,20 27,11 36,14 45,7 55,9" },
            { title: "Pending Actions", value: OPERATIONS_SNAPSHOT.pendingActions, sub: "Review required", icon: ClipboardCheck, tone: "violet", spark: "1,22 10,20 18,15 27,18 36,11 45,13 55,6" },
          ].map((metric) => <article key={metric.title} className="relative flex min-h-[104px] min-w-0 items-center gap-4 rounded-md border border-navy-200 bg-white px-3 py-2.5 shadow-sm">
            <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-full", metric.tone === "amber" ? "bg-amber-50 text-amber-600" : metric.tone === "green" ? "bg-emerald-50 text-emerald-600" : metric.tone === "violet" ? "bg-violet-50 text-violet-600" : "bg-blue-50 text-blue-700")}><metric.icon className="size-6"/></span>
            <div className="min-w-0 flex-1 pr-14"><h2 className="truncate text-xs font-medium text-navy-700">{metric.title}</h2><div className="mt-0.5 text-[24px] font-semibold leading-6 tabular-nums text-navy-900">{metric.value}</div><p className="mt-0.5 whitespace-nowrap text-[11px] text-navy-500">{metric.sub}</p></div>
            <svg aria-hidden="true" viewBox="0 0 56 28" className={cn("absolute right-3 top-1/2 hidden h-7 w-14 -translate-y-1/2 sm:block", metric.tone === "amber" ? "text-amber-400" : metric.tone === "green" ? "text-emerald-400" : metric.tone === "violet" ? "text-violet-400" : "text-blue-400")}><polyline points={metric.spark} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </article>)}
        </section>

        <section aria-labelledby="attention-title" className="mt-[5px] overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-navy-100 px-3 py-[11px]"><div className="flex items-center gap-2"><span className="flex size-7 items-center justify-center rounded-full bg-blue-50 text-blue-700"><AlertTriangle className="size-4"/></span><div><h2 id="attention-title" className="text-[18px] font-semibold leading-5">Operational Attention</h2><p className="text-xs text-navy-500">Priority items that need your attention.</p></div></div><button type="button" onClick={() => navigate("/reports?report=alarm-summary")} className="flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900">View All<ArrowRight className="size-3.5"/></button></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-xs"><thead className="bg-[#f0f4fa] text-left text-xs font-semibold text-navy-700"><tr>{["Priority", "Operational Item", "Vehicle / Reference", "Reported", "Status", "Action"].map((heading) => <th key={heading} className="px-3 py-[9px]">{heading}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">
            {filteredAttention.map((item) => <tr key={item.id} className="h-[35.2px] hover:bg-[#f8faff]"><td className="px-3 py-1"><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", item.priority === "High" ? "bg-rose-50 text-rose-700" : item.priority === "Medium" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700")}>{item.priority}</span></td><td className="px-3 py-1 font-medium text-navy-900">{item.title}</td><td className="px-3 py-1 font-mono text-[11px] text-navy-700">{item.plate}</td><td className="whitespace-nowrap px-3 py-1 text-[11px] tabular-nums text-navy-600">{reportedAt(item.time)}</td><td className="px-3 py-1"><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", item.status === "Resolved" ? "bg-emerald-50 text-emerald-700" : item.status === "Under Review" ? "bg-amber-50 text-amber-700" : item.status === "Pending" ? "bg-blue-50 text-blue-700" : "bg-rose-50 text-rose-700")}>{item.status}</span></td><td className="px-3 py-1"><button onClick={() => reviewRecord(item.vehicle)} className={cn("min-w-16 rounded border px-2.5 py-1 text-[10px] font-semibold", item.status === "Resolved" ? "border-blue-300 bg-white text-blue-700 hover:bg-blue-50" : "border-blue-600 bg-blue-600 text-white hover:bg-blue-700")}>{item.status === "Resolved" ? "View" : "Review"}</button></td></tr>)}
            {filteredAttention.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-xs text-navy-500">No operational attention items in {range.toLowerCase()}.</td></tr>}
          </tbody></table></div>
        </section>

        <section aria-labelledby="activity-title" className="rounded-md border border-navy-200 bg-white px-2 pb-2.5 pt-[7px] shadow-sm">
          <div className="mb-1.5 flex items-center gap-3 pl-1.5"><Activity className="size-6 text-blue-700"/><div><h2 id="activity-title" className="text-[18px] font-semibold leading-5">Module Activity</h2><p className="text-xs text-navy-500">Recent activity across operations modules</p></div><button type="button" onClick={() => document.querySelector('[aria-label="Operations modules"]')?.scrollIntoView({ behavior: "smooth", block: "start" })} className="ml-auto flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900">View All Modules<ArrowRight className="size-3.5"/></button></div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">{OPERATIONS_CARDS.map(({ title, stat, icon: Icon, to, tone }) => <Link key={title} to={to} className="flex min-h-[85px] min-w-0 items-center gap-[30px] rounded-md border border-navy-200 bg-white px-4 py-3 transition-colors hover:border-blue-300 hover:bg-blue-50/40"><span className={cn("flex size-14 shrink-0 items-center justify-center rounded-full", tone === "amber" ? "bg-amber-50 text-amber-600" : tone === "green" ? "bg-emerald-50 text-emerald-600" : tone === "violet" ? "bg-violet-50 text-violet-600" : "bg-blue-50 text-blue-700")}><Icon className="size-6"/></span><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-navy-900">{title}</span><span className="block truncate text-xs font-medium text-navy-700">{stat}</span><span className="mt-0.5 block truncate text-[11px] font-medium text-blue-700">View Details →</span></span><span aria-hidden="true" className="text-blue-700"><ArrowRight className="size-3.5"/></span></Link>)}</div>
        </section>

        {location.hash === "#geofences" && <section id="geofences" aria-label="Geofences and existing Operations data" className="scroll-mt-3 rounded-md border border-navy-200 bg-white p-3 shadow-sm">
          <h2 className="mb-2 text-sm font-semibold">Geofences · Existing Operations Data</h2>
          <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
            <div className="overflow-x-auto"><h3 className="mb-1 text-xs font-semibold">Geofence reference</h3><SimpleTable head={["Name", "Centre", "Radius", "Type", "Status"]} rows={GEOFENCES.map((geofence) => [geofence.name, `${geofence.lat.toFixed(4)}, ${geofence.lng.toFixed(4)}`, `${fmtInt(geofence.radiusM)} m`, geofence.name.includes("Depot") ? "Depot" : geofence.name.includes("Hub") ? "Service hub" : "Yard", <span key="active" className="font-medium text-green-700">Active</span>])}/></div>
            <div><h3 className="mb-1 text-xs font-semibold">Company accounts</h3><ul className="divide-y divide-navy-100">{COMPANIES.map((company: CompanyName) => <li key={company} className="flex justify-between py-1.5 text-xs"><span>{company}</span><span className="tabular-nums text-navy-600">{vehicles.filter((vehicle) => vehicle.company === company).length} vehicles</span></li>)}</ul><p className="mt-2 border-t border-navy-100 pt-2 text-[11px] text-navy-500">Maintenance & work orders are not connected in this demo.</p></div>
          </div>
        </section>}
      </div>
    </div>
  );
}
