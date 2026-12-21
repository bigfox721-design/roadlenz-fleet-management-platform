import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Activity, Cpu, Database, Film, MapPin, Monitor, PlayCircle, Radio, Server, SkipBack, SkipForward, Video, Route, Fuel, ShieldCheck, BusFront, LayoutDashboard, ArrowRight, CalendarDays, RefreshCw, Info, ChevronRight, ClipboardCheck, AlertTriangle } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { GEOFENCES, COMPANIES, SIM_NOW_ISO, SIM_NOW_MS } from "@/data/vehicles";
import { ALARM_EVENTS, DATE_RANGE_OPTIONS } from "@/data/fleetData";
import { tripRows } from "@/data/vehicleDetails";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge, PriorityBadge } from "@/components/common/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { fmtInt, fmtHm } from "@/lib/format";
import { STATUS_META } from "@/lib/status";
import type { CompanyName, Vehicle } from "@/types/fleet";
import { cn } from "@/utils/cn";

/* ---------- Shared placeholder shell ---------- */

function ModulePage({ breadcrumb, title, subtitle, actions, children }: { breadcrumb: string; title: string; subtitle: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-thin">
      <div className="mx-auto w-full max-w-[1440px] space-y-3 px-4 py-3">
        <PageHeader breadcrumb={breadcrumb} title={title} subtitle={subtitle} actions={actions} />
        {children}
      </div>
    </div>
  );
}

function PreviewNotice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-electric-100 bg-electric-50 px-3 py-2 text-[11px] leading-snug text-electric-800">
      <Radio className="mt-px size-3.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text }: { icon: typeof Video; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-center">
      <span className="flex size-9 items-center justify-center rounded-md bg-navy-50 text-navy-500">
        <Icon className="size-4" />
      </span>
      <p className="text-xs font-semibold text-navy-800">{title}</p>
      <p className="max-w-md text-[11px] text-navy-500">{text}</p>
    </div>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="border-b border-navy-200 text-left text-[10px] font-semibold uppercase tracking-wide text-navy-500">
          {head.map((h) => (
            <th key={h} className="px-3 py-1.5 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-navy-100">
        {rows.map((r, i) => (
          <tr key={i} className="hover:bg-navy-50">
            {r.map((c, j) => (
              <td key={j} className="px-3 py-1.5 tabular-nums text-navy-800">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function VehicleSelect({ vehicles, value, onChange }: { vehicles: Vehicle[]; value: string; onChange: (plate: string) => void }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Vehicle" className="w-52">
      {vehicles.map((v) => (
        <option key={v.plate} value={v.plate}>
          {v.plate} · {v.company}
        </option>
      ))}
    </Select>
  );
}

/* ---------- Track ---------- */

export function TrackPage() {
  const { vehicles, selectedPlate } = useFleet();
  const [plate, setPlate] = useState(selectedPlate);
  const [requested, setRequested] = useState(false);
  const selected = vehicles.find((v) => v.plate === plate) ?? vehicles[0];

  return (
    <ModulePage breadcrumb="Operations / Track" title="Track" subtitle="Historical route tracking for a selected vehicle">
      <Card className="flex flex-wrap items-end gap-3 p-3">
        <label className="space-y-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-navy-500">Vehicle</span>
          <VehicleSelect vehicles={vehicles} value={selected.plate} onChange={(p) => { setPlate(p); setRequested(false); }} />
        </label>
        <label className="space-y-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-navy-500">From</span>
          <Input type="date" defaultValue="2026-11-23" className="w-40" />
        </label>
        <label className="space-y-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-navy-500">To</span>
          <Input type="date" defaultValue="2026-11-23" className="w-40" />
        </label>
        <Button onClick={() => setRequested(true)}>
          <Route /> Load track
        </Button>
        <span className="ml-auto text-[11px] text-navy-500">Current position: {selected.location}, Chennai</span>
      </Card>

      {requested && (
        <PreviewNotice>
          Track history for <span className="font-semibold">{selected.plate}</span> requires the historical GPS store (<code className="font-mono">GET /api/v1/vehicles/{selected.plate}/track</code>). It is not connected in this preview, so no route is drawn.
        </PreviewNotice>
      )}

      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-8 flex flex-col">
          <CardHeader>
            <CardTitle>Route Map</CardTitle>
            <CardDescription>OpenStreetMap base layer · route overlay pending data source</CardDescription>
          </CardHeader>
          <div className="flex h-[340px] items-center justify-center bg-navy-50">
            <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-navy-300 bg-white/90 px-6 py-5 text-center">
              <MapPin className="size-5 text-navy-400" />
              <p className="text-xs font-semibold text-navy-800">Route will render here</p>
              <p className="text-[11px] text-navy-500">Start, stop and alert markers appear once track history is loaded.</p>
            </div>
          </div>
        </Card>

        <Card className="col-span-4 flex flex-col">
          <CardHeader>
            <CardTitle>Track Summary</CardTitle>
            <StatusBadge status={selected.status} />
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {[
              ["Distance", "—"],
              ["Moving time", "—"],
              ["Stops", "—"],
              ["Max speed", "—"],
              ["Start point", "—"],
              ["End point", "—"],
            ].map(([k, v]) => (
              <div key={k} className="border-b border-navy-100 pb-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">{k}</div>
                <div className="text-xs font-semibold text-navy-400">{v}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Track Points</CardTitle>
          <span className="text-[11px] text-navy-500">0 points loaded</span>
        </CardHeader>
        <EmptyState icon={Activity} title="No track points loaded" text="Select a vehicle and date range, then load track to list GPS points with speed, heading and ignition state." />
      </Card>
    </ModulePage>
  );
}

/* ---------- Video monitor ---------- */

export function VideoMonitorPage() {
  const { vehicles } = useFleet();
  const feed = useMemo(() => vehicles.filter((v) => v.status === "online" || v.status === "driving").slice(0, 4), [vehicles]);
  return (
    <ModulePage
      breadcrumb="Operations / Video Monitor"
      title="Video Monitor"
      subtitle="Multi-channel MDVR and dashcam wall for connected vehicles"
      actions={
        <>
          <Select defaultValue="8" className="w-28" aria-label="Layout">
            <option value="4">2 × 2 layout</option>
            <option value="8">4 × 2 layout</option>
          </Select>
          <Button variant="outline">
            <Film /> Event clips
          </Button>
        </>
      }
    >
      <PreviewNotice>
        Video channels are shown as placeholders. Live streams need an RL-MDVR or dashcam on the RoadLenz video gateway (RTSP / WebRTC). No real footage is displayed.
      </PreviewNotice>
      <div className="grid grid-cols-4 gap-3">
        {feed.flatMap((v) =>
          (["CH1", "CH2"] as const).map((ch) => (
            <div key={`${v.plate}-${ch}`} className="flex flex-col gap-1">
              <div className="relative aspect-video overflow-hidden rounded-md border border-navy-800 bg-navy-950">
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-navy-400">
                  <Video className="size-6 opacity-50" />
                  <span className="text-[10px] font-semibold tracking-[0.2em]">NO STREAM</span>
                </div>
                <span className="absolute left-2 top-2 rounded-sm bg-navy-900/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">{ch}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-navy-900">{v.plate}</span>
                <span className={cn("font-medium", STATUS_META[v.status].text)}>{STATUS_META[v.status].label}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </ModulePage>
  );
}

/* ---------- Playback ---------- */

export function PlaybackPage() {
  const { vehicles, selectedPlate } = useFleet();
  const [params, setParams] = useSearchParams();
  const plate = params.get("plate") ?? selectedPlate;
  const vehicle = vehicles.find((v) => v.plate === plate) ?? vehicles[0];
  const trips = tripRows(vehicle);

  return (
    <ModulePage
      breadcrumb="Operations / Playback"
      title="Playback"
      subtitle="Recorded video and telemetry replay synchronised by time"
      actions={
        <Select value={vehicle.plate} onChange={(e) => setParams({ plate: e.target.value })} aria-label="Vehicle" className="w-52">
          {vehicles.map((v) => (
            <option key={v.plate} value={v.plate}>
              {v.plate} · {v.company}
            </option>
          ))}
        </Select>
      }
    >
      <PreviewNotice>
        Replay uses the device recording index on the SD card (CH1 / CH2). The index service is not connected in this preview.
      </PreviewNotice>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" disabled title="Connect recording index to enable">
              <SkipBack />
            </Button>
            <Button size="icon" disabled title="Connect recording index to enable">
              <PlayCircle />
            </Button>
            <Button variant="outline" size="icon" disabled title="Connect recording index to enable">
              <SkipForward />
            </Button>
          </div>
          <Select defaultValue="1" className="w-20" aria-label="Playback speed">
            <option value="1">1×</option>
            <option value="2">2×</option>
            <option value="4">4×</option>
          </Select>
          <Input type="date" defaultValue="2026-11-23" className="w-40" aria-label="Playback date" />
          <div className="ml-auto flex items-center gap-2 text-[11px] text-navy-500">
            <Monitor className="size-3.5" /> {vehicle.plate} · Ch CH1 | CH2
          </div>
        </CardContent>
        <div className="border-t border-navy-100 px-3 pb-3 pt-2">
          <div className="relative h-7 rounded bg-navy-50">
            {Array.from({ length: 25 }, (_, h) => (
              <div key={h} className="absolute top-0 h-full border-l border-navy-200" style={{ left: `${(h / 24) * 100}%` }}>
                {h % 3 === 0 && <span className="absolute left-1 top-7 text-[10px] tabular-nums text-navy-500">{String(h % 24).padStart(2, "0")}:00</span>}
              </div>
            ))}
            <div className="absolute inset-y-1 left-0 right-0 flex items-center justify-center text-[10px] font-medium text-navy-400">Timeline index not loaded</div>
          </div>
          <div className="h-5" />
        </div>
      </Card>

      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-7">
          <CardHeader>
            <CardTitle>Trips · {vehicle.plate}</CardTitle>
            <span className="text-[11px] text-navy-500">{trips.length} trips today</span>
          </CardHeader>
          {trips.length === 0 ? (
            <EmptyState icon={Activity} title="No trips for this vehicle" text="The device is offline or has not reported movement today." />
          ) : (
            <SimpleTable
              head={["Trip", "Start", "End", "Route", "Distance", "Duration"]}
              rows={trips.map((t) => [t.id, t.start, t.end, `${t.from} → ${t.to}`, `${t.distanceKm} km`, t.duration])}
            />
          )}
        </Card>
        <Card className="col-span-5">
          <CardHeader>
            <CardTitle>Event Markers</CardTitle>
          </CardHeader>
          <SimpleTable
            head={["Time", "Event", "Priority"]}
            rows={ALARM_EVENTS.filter((a) => a.plate === vehicle.plate).map((a) => [fmtHm(a.time), a.type, <PriorityBadge key="p" priority={a.priority} />])}
          />
        </Card>
      </div>
    </ModulePage>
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

/* ---------- Server ---------- */

export function ServerPage() {
  const { counts } = useFleet();
  const services = [
    { name: "REST API gateway", endpoint: "/api/v1", status: "Operational", latency: "142 ms", uptime: "99.98%" },
    { name: "Live telemetry WebSocket", endpoint: "wss://…/ws/fleet", status: "Operational", latency: "38 ms", uptime: "99.95%" },
    { name: "GPS ingestion (TCP)", endpoint: ":7001 · JT/T 808", status: "Operational", latency: "—", uptime: "99.97%" },
    { name: "MDVR video gateway", endpoint: ":8554 · RTSP", status: "Standby", latency: "—", uptime: "—" },
    { name: "Time-series database", endpoint: "telemetry_db", status: "Healthy", latency: "11 ms", uptime: "100%" },
    { name: "Report generator", endpoint: "/api/v1/reports", status: "Operational", latency: "260 ms", uptime: "99.90%" },
  ];
  return (
    <ModulePage breadcrumb="Administration / Server" title="Server" subtitle="Service health, device connectivity and ingestion status">
      <PreviewNotice>Health figures are simulated for this preview. Connect the monitoring endpoint to show live metrics.</PreviewNotice>
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Devices online", value: `${counts.online + counts.driving + counts.parked}`, sub: `of ${counts.total} registered`, icon: Cpu },
          { label: "Telemetry rate", value: "1,284", sub: "messages / min (sim)", icon: Activity },
          { label: "API p95 latency", value: "182 ms", sub: "last 15 min (sim)", icon: Server },
          { label: "Storage used", value: "63%", sub: "telemetry + media (sim)", icon: Database },
        ].map((k) => (
          <Card key={k.label} className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex size-8 items-center justify-center rounded bg-electric-50 text-electric-600">
              <k.icon className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">{k.label}</div>
              <div className="text-lg font-semibold tabular-nums text-navy-900">{k.value}</div>
              <div className="truncate text-[11px] text-navy-500">{k.sub}</div>
            </div>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Service Status</CardTitle>
          <span className="text-[11px] text-navy-500">Checked every 30 s · simulated</span>
        </CardHeader>
        <SimpleTable
          head={["Service", "Endpoint", "Status", "Latency", "Uptime (30 d)"]}
          rows={services.map((s) => [
            <span key="n" className="font-semibold text-navy-900">{s.name}</span>,
            <span key="e" className="font-mono text-[11px] text-navy-600">{s.endpoint}</span>,
            <span key="s" className={cn("font-medium", s.status === "Standby" ? "text-orange-600" : "text-green-700")}>● {s.status}</span>,
            s.latency,
            s.uptime,
          ])}
        />
      </Card>
    </ModulePage>
  );
}
