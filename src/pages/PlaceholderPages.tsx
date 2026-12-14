import type { ReactNode } from "react";
import { Activity, Cpu, Database, MapPin, Radio, Server, Video, Wrench, Building2, Users } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { GEOFENCES, COMPANIES } from "@/data/vehicles";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fmtInt } from "@/lib/format";
import type { CompanyName } from "@/types/fleet";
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
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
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
        <Card className="col-span-12 xl:col-span-8">
          <CardHeader>
            <CardTitle>Geofences</CardTitle>
            <Button variant="outline" size="sm" disabled title="Geofence changes are not persisted in this demo">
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
        <Card className="col-span-12 xl:col-span-4">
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
    { name: "Frontend demo data adapter", endpoint: "local · simulated", status: "Demo", latency: "—", uptime: "—" },
    { name: "Telemetry animation", endpoint: "browser timer", status: "Demo", latency: "—", uptime: "—" },
    { name: "GPS ingestion", endpoint: "not configured", status: "Not connected", latency: "—", uptime: "—" },
    { name: "MDVR video gateway", endpoint: "not configured", status: "Not connected", latency: "—", uptime: "—" },
    { name: "Time-series database", endpoint: "not configured", status: "Not connected", latency: "—", uptime: "—" },
    { name: "Report generator", endpoint: "local CSV export", status: "Demo", latency: "—", uptime: "—" },
  ];
  return (
    <ModulePage breadcrumb="Administration / Server" title="Server" subtitle="Service health, device connectivity and ingestion status">
      <PreviewNotice>Health figures are simulated for this preview. Connect the monitoring endpoint to show live metrics.</PreviewNotice>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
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
            <span key="s" className={cn("font-medium", s.status === "Standby" ? "text-orange-600" : s.status === "Not connected" ? "text-navy-500" : "text-green-700")}>● {s.status}</span>,
            s.latency,
            s.uptime,
          ])}
        />
      </Card>
    </ModulePage>
  );
}
