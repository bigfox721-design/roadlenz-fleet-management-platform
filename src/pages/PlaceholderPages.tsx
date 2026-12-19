import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Activity, Cpu, Database, Film, MapPin, Monitor, PlayCircle, Radio, Server, SkipBack, SkipForward, Video, Wrench, Building2, Users, Route } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { GEOFENCES, COMPANIES } from "@/data/vehicles";
import { ALARM_EVENTS } from "@/data/fleetData";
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

export function OperationsPage() {
  const { vehicles } = useFleet();
  const drivers = new Set(vehicles.map((v) => v.driver)).size;
  const tiles = [
    { label: "Geofences", value: GEOFENCES.length, icon: MapPin },
    { label: "Companies", value: COMPANIES.length, icon: Building2 },
    { label: "Active drivers", value: drivers, icon: Users },
    { label: "Open work orders", value: 0, icon: Wrench },
  ];
  return (
    <ModulePage breadcrumb="Administration / Operations" title="Operations" subtitle="Geofences, companies, drivers and maintenance">
      <div className="grid grid-cols-4 gap-3">
        {tiles.map((t) => (
          <Card key={t.label} className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex size-8 items-center justify-center rounded bg-electric-50 text-electric-600">
              <t.icon className="size-4" />
            </span>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">{t.label}</div>
              <div className="text-lg font-semibold tabular-nums text-navy-900">{t.value}</div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-8">
          <CardHeader>
            <CardTitle>Geofences</CardTitle>
            <Button variant="outline" size="sm">
              Add geofence
            </Button>
          </CardHeader>
          <SimpleTable
            head={["Name", "Centre (lat, lng)", "Radius", "Type", "Status"]}
            rows={GEOFENCES.map((g) => [
              g.name,
              `${g.lat.toFixed(4)}, ${g.lng.toFixed(4)}`,
              `${fmtInt(g.radiusM)} m`,
              g.name.includes("Depot") ? "Depot" : g.name.includes("Hub") ? "Service hub" : "Yard",
              <span key="s" className="font-medium text-green-700">Active</span>,
            ])}
          />
        </Card>
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Company Accounts</CardTitle>
          </CardHeader>
          <ul className="divide-y divide-navy-100">
            {COMPANIES.map((c: CompanyName) => {
              const count = vehicles.filter((v) => v.company === c).length;
              return (
                <li key={c} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span className="font-medium text-navy-900">{c}</span>
                  <span className="tabular-nums text-navy-600">{count} vehicles</span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Maintenance & Work Orders</CardTitle>
          <Button variant="outline" size="sm" disabled>
            New work order
          </Button>
        </CardHeader>
        <EmptyState icon={Wrench} title="Maintenance module not connected" text="Service schedules and work orders will appear here once the maintenance system is integrated." />
      </Card>
    </ModulePage>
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
