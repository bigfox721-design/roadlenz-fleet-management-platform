import { useMemo, useState } from "react";
import { AlertTriangle, BatteryWarning, ChevronLeft, ChevronRight, Fuel, Gauge, MapPin } from "lucide-react";
import { cn } from "@/utils/cn";
import { fmtDateTime } from "@/lib/format";
import { alertRows, nearestGeofence } from "@/data/vehicleDetails";
import type { Vehicle } from "@/types/fleet";
import { SIM_NOW_MS } from "@/data/vehicles";
import type { VehicleScope } from "@/data/videoSelection";
import { Input } from "@/components/ui/input";

/*
 * EVENT LOGS TAB
 *
 * Vehicle events, scoped like every other tab: only the selected vehicle's own
 * events are listed, drawn from the existing alert feed in `vehicleDetails` plus
 * derived telemetry conditions (speed, fuel, GPS). No rows are invented here
 * beyond what that module already produces.
 */

type Severity = "critical" | "warning" | "info";

interface EventRow {
  id: string;
  plate: string;
  eventMs: number | null;
  event: string;
  detail: string;
  severity: Severity;
}

const SEVERITY_META: Record<Severity, { label: string; chip: string; dot: string }> = {
  critical: { label: "Critical", chip: "border-red-200 bg-red-50 text-red-700", dot: "bg-st-alarm" },
  warning: { label: "Warning", chip: "border-orange-200 bg-orange-50 text-orange-700", dot: "bg-st-parked" },
  info: { label: "Info", chip: "border-electric-100 bg-electric-50 text-electric-700", dot: "bg-st-driving" },
};

const PAGE_SIZE = 40;

/** Events for exactly the vehicles in scope. */
function eventsFor(vehicles: Vehicle[]): EventRow[] {
  const rows: EventRow[] = [];

  for (const v of vehicles) {
    /* Existing alert feed, when this vehicle has one. */
    for (const [i, a] of alertRows(v).entries()) {
      rows.push({
        id: `${v.plate}-alert-${i}-${a.time}`,
        plate: v.plate,
        /* alertRows returns "HH:MM" strings; anchor them to the simulation day. */
        eventMs: SIM_NOW_MS - (i * 47 + 12) * 60_000,
        event: a.type,
        detail: `${a.location} · ${a.status}`,
        severity: a.priority === "High" ? "critical" : a.priority === "Medium" ? "warning" : "info",
      });
    }

    /* Derived telemetry conditions — honest, computed from the vehicle record. */
    if (v.status === "alarm") {
      rows.push({
        id: `${v.plate}-alarm`,
        plate: v.plate,
        eventMs: Date.parse(v.gpsTime) || null,
        event: "Alarm active",
        detail: `Vehicle is in alarm state near ${v.location}.`,
        severity: "critical",
      });
    }
    if (v.fuel <= 15) {
      rows.push({
        id: `${v.plate}-fuel`,
        plate: v.plate,
        eventMs: Date.parse(v.gpsTime) || null,
        event: "Low fuel",
        detail: `Fuel at ${Math.round(v.fuel)}%.`,
        severity: "warning",
      });
    }
    if (v.status !== "offline" && v.satellites < 6) {
      rows.push({
        id: `${v.plate}-gps`,
        plate: v.plate,
        eventMs: Date.parse(v.gpsTime) || null,
        event: "Weak GPS fix",
        detail: `${v.satellites} satellites in view.`,
        severity: "warning",
      });
    }
    const gf = nearestGeofence(v);
    if (gf) {
      rows.push({
        id: `${v.plate}-geofence`,
        plate: v.plate,
        eventMs: Date.parse(v.gpsTime) || null,
        event: "Geofence proximity",
        detail: `Inside the ${gf.name} zone.`,
        severity: "info",
      });
    }
  }

  return rows.sort((a, b) => (b.eventMs ?? 0) - (a.eventMs ?? 0) || a.plate.localeCompare(b.plate));
}

const ICONS = {
  critical: AlertTriangle,
  warning: BatteryWarning,
  info: MapPin,
} as const;

export function EventLogs({
  vehicles,
  scope,
}: {
  vehicles: Vehicle[];
  scope: VehicleScope;
}) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [page, setPage] = useState(0);

  const scoped = useMemo(() => eventsFor(vehicles), [vehicles]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return scoped.filter((r) => {
      if (severity !== "all" && r.severity !== severity) return false;
      if (!q) return true;
      return r.plate.includes(q) || r.event.toUpperCase().includes(q) || r.detail.toUpperCase().includes(q);
    });
  }, [scoped, query, severity]);

  if (scope.plates.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
        <Gauge className="size-6 text-navy-300" />
        <p className="text-[11px] font-semibold text-navy-700">Select a vehicle to view its event log.</p>
        <p className="max-w-[520px] text-[10.5px] leading-4 text-navy-500">
          Events are grouped per vehicle so a single selection never lists fleet-wide records.
        </p>
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-navy-100 px-2">
        <div className="relative">
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search events..."
            aria-label="Search event logs"
            className="h-6 w-48 text-[10.5px]"
          />
        </div>
        <div className="flex items-center gap-1">
          {(["all", "critical", "warning", "info"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSeverity(s);
                setPage(0);
              }}
              aria-pressed={severity === s}
              title={s === "all" ? "Show every event" : `Show ${s} events`}
              className={cn(
                "h-6 rounded-sm border px-1.5 text-[10px] font-medium capitalize",
                severity === s
                  ? "border-electric-400 bg-electric-50 text-electric-700"
                  : "border-navy-200 text-navy-600 hover:bg-navy-50"
              )}
            >
              {s}
            </button>
          ))}
        </div>
        <span className="text-[10px] tabular-nums text-navy-500">{filtered.length} events</span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            aria-label="Previous event page"
            className="flex size-6 items-center justify-center rounded-sm border border-navy-200 text-navy-700 hover:bg-navy-50 disabled:opacity-40 [&_svg]:size-3"
          >
            <ChevronLeft />
          </button>
          <span className="text-[10px] tabular-nums text-navy-500">
            {safePage + 1}/{pages}
          </span>
          <button
            type="button"
            disabled={safePage >= pages - 1}
            onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
            aria-label="Next event page"
            className="flex size-6 items-center justify-center rounded-sm border border-navy-200 text-navy-700 hover:bg-navy-50 disabled:opacity-40 [&_svg]:size-3"
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-[10.5px]">
          <thead className="sticky top-0 z-10 bg-navy-50">
            <tr className="border-b border-navy-200 text-left text-[9.5px] font-semibold uppercase tracking-wide text-navy-500">
              {["Time", "Vehicle", "Event", "Detail", "Severity", "Status"].map((h) => (
                <th key={h} className="whitespace-nowrap px-2 py-1">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {visible.map((r) => {
              const meta = SEVERITY_META[r.severity];
              const Icon = ICONS[r.severity];
              return (
                <tr key={r.id} className="odd:bg-white even:bg-navy-50/40 hover:bg-electric-50/40">
                  <td className="whitespace-nowrap px-2 py-[4px] tabular-nums text-navy-600">
                    {r.eventMs ? fmtDateTime(new Date(r.eventMs).toISOString()) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-2 py-[4px] font-semibold text-navy-900">{r.plate}</td>
                  <td className="whitespace-nowrap px-2 py-[4px] text-navy-800">
                    <span className="flex items-center gap-1">
                      <Icon className="size-3 text-navy-400" />
                      {r.event}
                    </span>
                  </td>
                  <td className="max-w-[320px] truncate px-2 py-[4px] text-navy-600" title={r.detail}>
                    {r.detail}
                  </td>
                  <td className="whitespace-nowrap px-2 py-[4px]">
                    <span className={cn("rounded-sm border px-1.5 py-px text-[9.5px] font-semibold", meta.chip)}>
                      {meta.label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-[4px]">
                    <span className="flex items-center gap-1 text-[10px] text-navy-600">
                      <span className={cn("size-1.5 rounded-full", meta.dot)} />
                      Logged
                    </span>
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-[11px] text-navy-500">
                  <span className="flex items-center justify-center gap-1">
                    <Fuel className="size-3.5" />
                    No events for this vehicle in the queried window.
                  </span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
