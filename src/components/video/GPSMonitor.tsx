import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Crosshair, Download, Search, Truck } from "lucide-react";
import { cn } from "@/utils/cn";
import { STATUS_META } from "@/lib/status";
import { fmtDateTime } from "@/lib/format";
import { CAPABILITY_META, videoProfile } from "@/data/videoCameras";
import { compassPoint, gpsHistoryToCsv, gpsRowsFor, gpsSummary, type GpsHistoryRow } from "@/data/videoGps";
import type { Vehicle } from "@/types/fleet";
import type { VehicleScope } from "@/data/videoSelection";
import { Input } from "@/components/ui/input";

/*
 * GPS MONITOR TAB
 *
 * Shows GPS records for the vehicles in the shared selection scope — and only
 * those. The row set is built per selected vehicle by `gpsRowsFor`, so there is
 * no fleet-wide record list here that could leak another vehicle's data. Search,
 * sort, paging and export all operate on that filtered set.
 *
 * With nothing selected it shows a prompt rather than defaulting to the fleet.
 */

type SortKey = "gpsMs" | "plate" | "speed" | "location" | "status";

const PAGE_SIZE = 40;

export function GPSMonitor({
  vehicles,
  scope,
  onExport,
}: {
  /** Vehicles in scope, already resolved from the fleet list. */
  vehicles: Vehicle[];
  scope: VehicleScope;
  onExport: (csv: string, rowCount: number, plate: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "gpsMs", dir: -1 });
  const [page, setPage] = useState(0);

  /* Queried per selected vehicle: one selection ⇒ that vehicle's rows only. */
  const scoped = useMemo(
    () => gpsRowsFor(vehicles, (plate) => {
      const v = vehicles.find((x) => x.plate === plate);
      return v ? videoProfile(v).liveChannels : 0;
    }),
    [vehicles]
  );

  const summary = useMemo(() => gpsSummary(scoped), [scoped]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    const rows = q
      ? scoped.filter(
          (r) =>
            r.plate.includes(q) ||
            r.location.toUpperCase().includes(q) ||
            r.company.toUpperCase().includes(q) ||
            r.grouping.toUpperCase().includes(q)
        )
      : scoped;
    return [...rows].sort((a, b) => {
      const { key, dir } = sort;
      const av = a[key];
      const bv = b[key];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [scoped, query, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "gpsMs" ? -1 : 1 }));

  /* ---- No selection: explicit prompt, never the whole fleet ---- */
  if (scope.plates.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
        <Crosshair className="size-6 text-navy-300" />
        <p className="text-[11px] font-semibold text-navy-700">Select a vehicle to view GPS information.</p>
        <p className="max-w-[520px] text-[10.5px] leading-4 text-navy-500">
          Pick a vehicle in the navigator, or click a marker on the map. The table then lists that vehicle&apos;s GPS
          records only.
        </p>
      </div>
    );
  }

  /* ---- Selected, but this vehicle produced no fixes ---- */
  if (scoped.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
        <Crosshair className="size-6 text-navy-300" />
        <p className="text-[11px] font-semibold text-navy-700">No GPS history available for this vehicle.</p>
        <p className="max-w-[520px] text-[10.5px] leading-4 text-navy-500">
          {scopeLabelText(vehicles, scope)} has not reported any position fixes in the queried window.
        </p>
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* ---- Selected vehicle heading ---- */}
      <div
        data-gps-scope={scope.multi ? scope.plates.join(",") : vehicles[0]?.plate ?? ""}
        className="flex h-8 shrink-0 items-center gap-2 border-b border-navy-200 bg-white px-3"
      >
        {scope.multi ? (
          <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-navy-900">
            <Truck className="size-4 text-navy-500" />
            {scope.plates.length} vehicles selected
          </span>
        ) : (
          <>
            <Truck className={cn("size-4 shrink-0", STATUS_META[vehicles[0]?.status ?? "offline"].text)} />
            <SelectionHeading vehicle={vehicles[0]} />
          </>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {!scope.multi && vehicles[0] && (
            <span className={cn("flex items-center gap-1 text-[11px] font-medium", STATUS_META[vehicles[0].status].text)}>
              <span className={cn("size-1.5 rounded-full", STATUS_META[vehicles[0].status].dot)} />
              {STATUS_META[vehicles[0].status].label}
            </span>
          )}
          <span className="text-[11.5px] font-semibold tabular-nums text-navy-800">
            {scoped.length} GPS Record{scoped.length === 1 ? "" : "s"}
          </span>
          <span className="text-navy-400">·</span>
          <span
            title="History rows are synthesised locally; the newest row per vehicle is the live feed fix"
            className={cn(
              "rounded-sm border px-1.5 py-[1px] text-[9px] font-bold tracking-wide",
              summary.simulatedCount > 0
                ? "border-orange-300 bg-orange-50 text-orange-700"
                : "border-green-200 bg-green-50 text-green-700"
            )}
          >
            {summary.simulatedCount > 0 ? `SIMULATED HISTORY · ${summary.simulatedCount}` : "LIVE FEED"}
          </span>
        </span>
      </div>

      {/* ---- Toolbar ---- */}
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-navy-100 px-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-navy-400" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search this vehicle's records..."
            aria-label="Search GPS records"
            className="h-6 w-56 pl-7 text-[11px]"
          />
        </div>
        <span className="text-[10.5px] tabular-nums text-navy-500">{filtered.length} shown</span>
        <span className="hidden text-[10px] tabular-nums text-navy-400 md:inline">
          max {summary.maxSpeed} km/h · avg {summary.avgSpeed} km/h · {summary.stops} stop{summary.stops === 1 ? "" : "s"}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onExport(gpsHistoryToCsv(filtered), filtered.length, scope.multi ? null : vehicles[0]?.plate ?? null)}
            aria-label="Export GPS table to CSV"
            title={`Download these ${filtered.length} filtered rows as CSV`}
            className="flex h-6 items-center gap-1 rounded-sm border border-navy-200 px-2 text-[10.5px] font-medium text-navy-700 hover:bg-navy-50"
          >
            <Download className="size-3" />
            Export Excel
          </button>
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            aria-label="Previous GPS page"
            title="Previous page"
            className="flex size-6 items-center justify-center rounded-sm border border-navy-200 text-navy-700 hover:bg-navy-50 disabled:opacity-40 [&_svg]:size-3.5"
          >
            <ChevronLeft />
          </button>
          <span className="text-[10.5px] tabular-nums text-navy-500">
            {safePage + 1}/{pages}
          </span>
          <button
            type="button"
            disabled={safePage >= pages - 1}
            onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
            aria-label="Next GPS page"
            title="Next page"
            className="flex size-6 items-center justify-center rounded-sm border border-navy-200 text-navy-700 hover:bg-navy-50 disabled:opacity-40 [&_svg]:size-3.5"
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      {/* ---- Table ---- */}
      <div className="scroll-thin min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-[11px]">
          <thead className="sticky top-0 z-10 bg-white">
            <tr className="border-b border-navy-200 text-left text-[10.5px] font-semibold text-navy-600">
              <Th label="GPS Time" onClick={() => toggleSort("gpsMs")} sort={sort} sortKey="gpsMs" />
              <Th label="Speed" onClick={() => toggleSort("speed")} sort={sort} sortKey="speed" />
              <Th label="Location" onClick={() => toggleSort("location")} sort={sort} sortKey="location" />
              <Th label="Longitude" />
              <Th label="Latitude" />
              <Th label="Direction" />
              <Th label="Status" onClick={() => toggleSort("status")} sort={sort} sortKey="status" />
              <Th label="" className="w-8" />
            </tr>
          </thead>
          <tbody>
            {visible.map((r: GpsHistoryRow, i) => {
              const meta = STATUS_META[r.status];
              /* "Moving" reads better than the raw "Driving" in a speed table. */
              const label = r.status === "driving" ? "Moving" : meta.label;
              return (
                <tr
                  key={`${r.plate}-${r.gpsMs}-${i}`}
                  className="border-b border-navy-100 odd:bg-white even:bg-navy-50/50 hover:bg-electric-50/40"
                >
                  <td className="whitespace-nowrap px-3 py-[5px] tabular-nums text-navy-700">
                    {fmtDateTime(new Date(r.gpsMs).toISOString())}
                  </td>
                  <td className="whitespace-nowrap px-3 py-[5px] tabular-nums text-navy-700">{r.speed} km/h</td>
                  <td className="max-w-[180px] truncate px-3 py-[5px] text-navy-800" title={r.location}>
                    {r.location}
                  </td>
                  <td className="whitespace-nowrap px-3 py-[5px] tabular-nums text-navy-700">{r.lng.toFixed(5)}</td>
                  <td className="whitespace-nowrap px-3 py-[5px] tabular-nums text-navy-700">{r.lat.toFixed(5)}</td>
                  <td className="whitespace-nowrap px-3 py-[5px] text-navy-700">
                    {compassPoint(r.heading)} <span className="tabular-nums">{r.heading}°</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-[5px]">
                    <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-medium", meta.text)}>
                      <span className={cn("size-1.5 rounded-full", meta.dot)} />
                      {label}
                    </span>
                  </td>
                  <td className="px-1 py-[5px]">
                    <span
                      title={r.kind === "current" ? "Live feed fix" : "Synthesised history row"}
                      className={cn(
                        "block rounded-sm border px-1 text-center text-[8px] font-bold",
                        r.kind === "current"
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-orange-200 bg-orange-50 text-orange-700"
                      )}
                    >
                      {r.kind === "current" ? "LIVE" : "SIM"}
                    </span>
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-[11px] text-navy-500">
                  No records match “{query}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** "TN09DC4016 | PRM TRAVELS | Container Truck" plus its video capability. */
function SelectionHeading({ vehicle }: { vehicle?: Vehicle }) {
  if (!vehicle) return <span className="text-[10.5px] font-semibold text-navy-800">—</span>;
  const cap = CAPABILITY_META[videoProfile(vehicle).capability];
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-[10.5px] font-semibold text-navy-900">{vehicle.plate}</span>
      <span className="text-navy-300">|</span>
      <span className="text-[10px] font-medium uppercase tracking-wide text-navy-600">{vehicle.company}</span>
      <span className="text-navy-300">|</span>
      <span className="text-[10px] text-navy-600">{vehicle.type}</span>
      <span className={cn("flex items-center gap-1 text-[9px] font-medium", cap.text)}>
        <span className={cn("size-1.5 rounded-full", cap.dot)} />
        {cap.label}
      </span>
    </span>
  );
}

function scopeLabelText(vehicles: Vehicle[], scope: VehicleScope) {
  return scope.multi ? `${scope.plates.length} selected vehicles` : vehicles[0]?.plate ?? "The selected vehicle";
}

function Th({
  label,
  onClick,
  sort,
  sortKey,
  className,
}: {
  label: string;
  onClick?: () => void;
  sort?: { key: SortKey; dir: 1 | -1 };
  sortKey?: SortKey;
  className?: string;
}) {
  const active = sort && sortKey && sort.key === sortKey;
  return (
    <th className={cn("whitespace-nowrap px-2 py-1 font-semibold", className)}>
      {onClick ? (
        <button type="button" onClick={onClick} className="inline-flex items-center gap-0.5 hover:text-navy-800" title={`Sort by ${label}`}>
          {label}
          {active ? (
            sort!.dir === 1 ? (
              <ArrowUp className="size-2.5" />
            ) : (
              <ArrowDown className="size-2.5" />
            )
          ) : (
            <ArrowUp className="size-2.5 opacity-25" />
          )}
        </button>
      ) : (
        label
      )}
    </th>
  );
}
