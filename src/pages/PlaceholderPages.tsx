import type { ReactNode } from "react";
import { Activity, Cpu, Database, Radio, Server } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="flex items-start gap-2 rounded-md border border-electric-100 bg-electric-50 px-3 py-2 text-xs leading-snug text-electric-800">
      <Radio className="mt-px size-3.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-navy-200 text-left text-xs font-semibold uppercase tracking-wide text-navy-500">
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
              <div className="text-xs font-semibold uppercase tracking-wide text-navy-500">{k.label}</div>
              <div className="text-lg font-semibold tabular-nums text-navy-900">{k.value}</div>
              <div className="truncate text-xs text-navy-500">{k.sub}</div>
            </div>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Service Status</CardTitle>
          <span className="text-xs text-navy-500">Checked every 30 s · simulated</span>
        </CardHeader>
        <SimpleTable
          head={["Service", "Endpoint", "Status", "Latency", "Uptime (30 d)"]}
          rows={services.map((s) => [
            <span key="n" className="font-semibold text-navy-900">{s.name}</span>,
            <span key="e" className="font-mono text-xs text-navy-600">{s.endpoint}</span>,
            <span key="s" className={cn("font-medium", s.status === "Standby" ? "text-orange-600" : s.status === "Not connected" ? "text-navy-500" : "text-green-700")}>● {s.status}</span>,
            s.latency,
            s.uptime,
          ])}
        />
      </Card>
    </ModulePage>
  );
}
