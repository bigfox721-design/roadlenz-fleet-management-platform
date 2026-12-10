import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  BellRing,
  ChevronRight,
  Gauge,
  MapPin,
  Navigation,
  ParkingSquare,
  Route,
  TrendingUp,
  Truck,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { ALARM_EVENTS, MOVEMENT_METRICS, REPORTS, TREND_RANGES } from "@/data/fleetData";
import { fmtDec, fmtInt, fmtPct, fmtDateTime, fmtTimeAgo } from "@/lib/format";
import { STATUS_META } from "@/lib/status";
import { SIM_NOW_MS } from "@/data/vehicles";
import type { CompanySummaryRow, MovementMetric, ReportId, StatusCounts, StatusFilter, TrendPoint, TrendRange, Vehicle, VehicleStatus } from "@/types/fleet";
import { cn } from "@/utils/cn";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PriorityBadge, StatusBadge, StatusDot } from "@/components/common/StatusBadge";

/* ---------- KPI cards ---------- */

export interface KpiCardProps {
  label: string;
  value: number;
  sub: string;
  icon: LucideIcon;
  accent: string;
  active: boolean;
  onClick: () => void;
}

export function KpiCard({ label, value, sub, icon: Icon, accent, active, onClick }: KpiCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex flex-col gap-2 rounded-md border bg-white px-3 py-2.5 text-left transition-colors hover:border-navy-300",
        active ? "border-electric-500 ring-1 ring-electric-500" : "border-navy-200"
      )}
      style={{ borderTop: `2px solid ${accent}` }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">{label}</span>
        <span className="flex size-6 items-center justify-center rounded" style={{ backgroundColor: `${accent}1A`, color: accent }}>
          <Icon className="size-3.5" />
        </span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-2xl font-semibold leading-none tabular-nums text-navy-900">{fmtInt(value)}</span>
        <span className="truncate text-[11px] text-navy-500">{sub}</span>
      </div>
    </button>
  );
}

export const KPI_ICONS = { total: Truck, online: Wifi, driving: Navigation, parked: ParkingSquare, offline: WifiOff, alarm: BellRing };

/* ---------- Status distribution doughnut ---------- */

interface DoughnutDatum {
  key: VehicleStatus;
  name: string;
  value: number;
  color: string;
}

export function StatusDoughnut({
  counts,
  activeFilter,
  onSelect,
}: {
  counts: StatusCounts;
  activeFilter: StatusFilter | null;
  onSelect: (status: VehicleStatus) => void;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const data: DoughnutDatum[] = (["online", "driving", "parked", "offline"] as VehicleStatus[]).map((key) => ({
    key,
    name: STATUS_META[key].label,
    value: counts[key],
    color: STATUS_META[key].hex,
  }));
  const hovered = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="flex items-center gap-4">
      <div className="relative size-[168px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={54}
              outerRadius={80}
              paddingAngle={1}
              stroke="#ffffff"
              strokeWidth={1}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
              onMouseEnter={(_: unknown, index: number) => setHoverIdx(index)}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={(_: unknown, index: number) => onSelect(data[index].key)}
            >
              {data.map((d, i) => (
                <Cell
                  key={d.key}
                  fill={d.color}
                  opacity={hoverIdx === null || hoverIdx === i ? 1 : 0.35}
                  stroke={activeFilter === d.key ? "#0b1f3a" : "#ffffff"}
                  strokeWidth={activeFilter === d.key ? 2 : 1}
                  style={{ cursor: "pointer" }}
                />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {hovered ? (
            <>
              <span className="text-[11px] font-medium uppercase tracking-wide text-navy-500">{hovered.name}</span>
              <span className="text-xl font-semibold tabular-nums text-navy-900">{hovered.value}</span>
              <span className="text-[11px] text-navy-500">{fmtPct(hovered.value, counts.total)}</span>
            </>
          ) : (
            <>
              <span className="text-[22px] font-semibold leading-6 tabular-nums text-navy-900">{counts.total}</span>
              <span className="text-[11px] text-navy-500">Total Vehicles</span>
            </>
          )}
        </div>
      </div>

      <ul className="min-w-0 flex-1 space-y-1">
        {data.map((d, i) => (
          <li key={d.key}>
            <button
              type="button"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={() => onSelect(d.key)}
              className={cn(
                "grid w-full grid-cols-[auto_1fr_auto_auto] items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-navy-50",
                activeFilter === d.key && "bg-electric-50"
              )}
            >
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: d.color }} />
              <span className="text-navy-700">{d.name}</span>
              <span className="font-semibold tabular-nums text-navy-900">{d.value}</span>
              <span className="w-11 text-right tabular-nums text-navy-500">{fmtPct(d.value, counts.total)}</span>
            </button>
          </li>
        ))}
        <li className="grid grid-cols-[auto_1fr_auto_auto] gap-2 border-t border-navy-100 px-1.5 pt-1.5 text-xs">
          <span />
          <span className="font-medium text-navy-700">Total</span>
          <span className="font-semibold tabular-nums text-navy-900">{counts.total}</span>
          <span className="w-11 text-right tabular-nums text-navy-500">100%</span>
        </li>
      </ul>
    </div>
  );
}

/* ---------- Connectivity trend ---------- */

export function ConnectivityChart({
  data,
  range,
  onRangeChange,
}: {
  data: TrendPoint[];
  range: TrendRange;
  onRangeChange: (r: TrendRange) => void;
}) {
  const [hidden, setHidden] = useState<Record<"online" | "offline", boolean>>({ online: false, offline: false });
  const toggle = (key: "online" | "offline") => setHidden((h) => ({ ...h, [key]: !h[key] }));
  const last = data[data.length - 1];

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11px]">
          <button type="button" onClick={() => toggle("online")} className={cn("flex items-center gap-1.5", hidden.online && "opacity-40")}>
            <span className="h-0.5 w-4 rounded bg-st-online" />
            <span className="text-navy-700">Online</span>
            <span className="font-semibold tabular-nums text-navy-900">{last.online}</span>
          </button>
          <button type="button" onClick={() => toggle("offline")} className={cn("flex items-center gap-1.5", hidden.offline && "opacity-40")}>
            <span className="h-0.5 w-4 rounded bg-st-offline" />
            <span className="text-navy-700">Offline</span>
            <span className="font-semibold tabular-nums text-navy-900">{last.offline}</span>
          </button>
        </div>
        <div className="inline-flex rounded-md border border-navy-200 p-0.5">
          {TREND_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRangeChange(r)}
              className={cn(
                "h-6 rounded-sm px-2 text-[11px] font-medium",
                range === r ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="#eceff4" vertical={false} />
            <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#5e6f88" }} tickLine={false} axisLine={{ stroke: "#dbe1ea" }} minTickGap={18} />
            <YAxis tick={{ fontSize: 10, fill: "#5e6f88" }} tickLine={false} axisLine={false} domain={[0, 80]} />
            <Tooltip contentStyle={{ fontSize: 11, borderRadius: 4, border: "1px solid #dbe1ea", boxShadow: "none" }} />
            {!hidden.online && (
              <Line type="monotone" dataKey="online" name="Online" stroke="#16a34a" strokeWidth={2} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
            )}
            {!hidden.offline && (
              <Line type="monotone" dataKey="offline" name="Offline" stroke="#8b95a7" strokeWidth={2} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ---------- Recent alarms ---------- */

export function RecentAlarms({ onRowClick }: { onRowClick: (plate: string) => void }) {
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto scroll-thin">
        <table className="w-full text-xs">
          <thead>
            <tr className="sticky top-0 bg-white text-left text-[11px] font-semibold text-navy-500">
              <th className="px-2 py-1.5 font-semibold">Vehicle No.</th>
              <th className="px-2 py-1.5 font-semibold">Alarm Type</th>
              <th className="px-2 py-1.5 font-semibold">Timestamp</th>
              <th className="px-2 py-1.5 font-semibold">Location</th>
              <th className="px-2 py-1.5 font-semibold">Priority</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {ALARM_EVENTS.map((a) => (
              <tr key={a.id} onClick={() => onRowClick(a.plate)} className="cursor-pointer hover:bg-navy-50">
                <td className="px-2 py-1.5 font-semibold text-navy-900">{a.plate}</td>
                <td className="px-2 py-1.5 text-navy-700">{a.type}</td>
                <td className="whitespace-nowrap px-2 py-1.5 tabular-nums text-navy-600">{fmtDateTime(a.time)}</td>
                <td className="px-2 py-1.5 text-navy-700">{a.location}</td>
                <td className="px-2 py-1.5">
                  <PriorityBadge priority={a.priority} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-navy-100 pt-2">
        <span className="text-[11px] text-navy-500">Last 24 hours · {ALARM_EVENTS.length} events</span>
        <Button variant="link" size="xs" onClick={() => navigate("/reports?report=alarm")} className="font-semibold">
          View All <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

/* ---------- Movement analytics ---------- */

function MetricSpark({ series }: { series: number[] }) {
  const data = series.map((v, i) => ({ i, v }));
  return (
    <div className="h-9 w-24 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <Bar dataKey="v" fill="#1f6feb" radius={[2, 2, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MovementAnalytics() {
  return (
    <div className="divide-y divide-navy-100">
      {MOVEMENT_METRICS.map((m: MovementMetric) => (
        <div key={m.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">{m.label}</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl font-semibold tabular-nums text-navy-900">{fmtInt(m.value)}</span>
              <span className="text-xs text-navy-500">{m.unit}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-0.5 rounded-sm bg-green-50 px-1 font-semibold text-green-700">
                <TrendingUp className="size-3" />+{fmtDec(m.change)}%
              </span>
              <span className="text-navy-500">vs previous 7 days</span>
            </div>
          </div>
          <MetricSpark series={m.series} />
        </div>
      ))}
    </div>
  );
}

/* ---------- Company summary ---------- */

export function CompanySummaryTable({ rows, onCompanyClick }: { rows: CompanySummaryRow[]; onCompanyClick: (c: CompanySummaryRow["company"]) => void }) {
  const total = rows.reduce(
    (acc, r) => ({
      total: acc.total + r.total,
      online: acc.online + r.online,
      driving: acc.driving + r.driving,
      parked: acc.parked + r.parked,
      offline: acc.offline + r.offline,
    }),
    { total: 0, online: 0, driving: 0, parked: 0, offline: 0 }
  );
  const cols: { key: keyof Omit<CompanySummaryRow, "company">; label: string; color?: string }[] = [
    { key: "total", label: "Total" },
    { key: "online", label: "Online", color: STATUS_META.online.text },
    { key: "driving", label: "Driving", color: STATUS_META.driving.text },
    { key: "parked", label: "Parked", color: STATUS_META.parked.text },
    { key: "offline", label: "Offline", color: STATUS_META.offline.text },
  ];
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="border-b border-navy-200 text-left text-[11px] font-semibold uppercase tracking-wide text-navy-500">
          <th className="px-2 py-1.5">Company</th>
          {cols.map((c) => (
            <th key={c.key} className="px-2 py-1.5 text-right">
              {c.label}
            </th>
          ))}
          <th className="px-2 py-1.5 text-right">Share</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-navy-100">
        {rows.map((r) => (
          <tr key={r.company} onClick={() => onCompanyClick(r.company)} className="cursor-pointer hover:bg-navy-50">
            <td className="px-2 py-1.5 font-semibold text-navy-900">
              <span className="inline-flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-electric-500" />
                {r.company}
              </span>
            </td>
            {cols.map((c) => (
              <td key={c.key} className={cn("px-2 py-1.5 text-right tabular-nums", c.key === "total" ? "font-semibold text-navy-900" : c.color ?? "text-navy-700")}>
                {r[c.key]}
              </td>
            ))}
            <td className="px-2 py-1.5 text-right tabular-nums text-navy-500">{fmtPct(r.total, total.total)}</td>
          </tr>
        ))}
        <tr className="bg-navy-50 font-semibold text-navy-900">
          <td className="px-2 py-1.5">All companies</td>
          <td className="px-2 py-1.5 text-right tabular-nums">{total.total}</td>
          <td className="px-2 py-1.5 text-right tabular-nums text-green-700">{total.online}</td>
          <td className="px-2 py-1.5 text-right tabular-nums text-electric-600">{total.driving}</td>
          <td className="px-2 py-1.5 text-right tabular-nums text-orange-600">{total.parked}</td>
          <td className="px-2 py-1.5 text-right tabular-nums text-slate-500">{total.offline}</td>
          <td className="px-2 py-1.5 text-right tabular-nums">100%</td>
        </tr>
      </tbody>
    </table>
  );
}

/* ---------- Quick report access ---------- */

const REPORT_ICONS: Record<ReportId, LucideIcon> = {
  mileage: Route,
  trip: MapPin,
  alarm: BellRing,
  utilisation: Gauge,
};

export function QuickReportCards() {
  const navigate = useNavigate();
  return (
    <div className="grid grid-cols-4 gap-3">
      {REPORTS.map((r) => {
        const Icon = REPORT_ICONS[r.id];
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => navigate(`/reports?report=${r.id}`)}
            className="group flex items-center gap-3 rounded-md border border-navy-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-electric-300 hover:bg-electric-50/40"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded bg-electric-50 text-electric-600">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-navy-900">{r.title}</span>
              <span className="block truncate text-[11px] text-navy-500">{r.description}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-navy-300 group-hover:text-electric-500" />
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Filtered vehicle records ---------- */

export function FilteredRecordsPanel({
  title,
  vehicles,
  selectedPlate,
  onSelect,
  onOpenLive,
  onClear,
}: {
  title: string;
  vehicles: Vehicle[];
  selectedPlate: string;
  onSelect: (plate: string) => void;
  onOpenLive: () => void;
  onClear: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Activity className="size-3.5 text-electric-600" />
          <CardTitle>Vehicle Records · {title}</CardTitle>
          <span className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-navy-700">{vehicles.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onOpenLive} disabled={vehicles.length === 0}>
            Open in Live Fleet <ChevronRight />
          </Button>
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear filter
          </Button>
        </div>
      </CardHeader>
      {vehicles.length === 0 ? (
        <CardContent className="py-4 text-center text-xs text-navy-500">No vehicles are currently in this state.</CardContent>
      ) : (
        <div className="max-h-52 overflow-auto scroll-thin">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-navy-100 text-left text-[11px] font-semibold uppercase tracking-wide text-navy-500">
                <th className="px-3 py-1.5">Vehicle No.</th>
                <th className="px-3 py-1.5">Company</th>
                <th className="px-3 py-1.5">Status</th>
                <th className="px-3 py-1.5">Location</th>
                <th className="px-3 py-1.5 text-right">Speed</th>
                <th className="px-3 py-1.5">Device No.</th>
                <th className="px-3 py-1.5">Last GPS Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {vehicles.map((v) => (
                <tr
                  key={v.plate}
                  onClick={() => onSelect(v.plate)}
                  className={cn("cursor-pointer hover:bg-navy-50", selectedPlate === v.plate && "bg-electric-50/60")}
                >
                  <td className="px-3 py-1.5 font-semibold text-navy-900">
                    <span className="inline-flex items-center gap-2">
                      <StatusDot status={v.status} />
                      {v.plate}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-navy-700">{v.company}</td>
                  <td className="px-3 py-1.5">
                    <StatusBadge status={v.status} />
                  </td>
                  <td className="px-3 py-1.5 text-navy-700">{v.location}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-navy-700">{Math.round(v.speed)} km/h</td>
                  <td className="px-3 py-1.5 tabular-nums text-navy-600">{v.deviceNo}</td>
                  <td className="px-3 py-1.5 tabular-nums text-navy-600">
                    {fmtDateTime(v.gpsTime)} <span className="text-navy-400">· {fmtTimeAgo(v.gpsTime, SIM_NOW_MS)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ---------- Panel wrapper used by the overview ---------- */

export function DashboardPanel({
  title,
  description,
  actions,
  className,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {actions}
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col">{children}</CardContent>
    </Card>
  );
}
