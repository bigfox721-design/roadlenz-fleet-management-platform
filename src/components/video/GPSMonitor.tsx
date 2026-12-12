import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, Search } from "lucide-react";
import { cn } from "@/utils/cn";
import { STATUS_META } from "@/lib/status";
import { fmtDateTime } from "@/lib/format";
import { gpsRows, gpsToCsv, type GpsRow } from "@/data/videoDemo";
import { videoProfile } from "@/data/videoCameras";
import type { Vehicle } from "@/types/fleet";
import { Input } from "@/components/ui/input";

/*
 * GPS MONITOR TAB
 *
 * A real view of application state: every coordinate, speed and timestamp comes
 * from the shared fleet dataset, so this table cannot disagree with the map or
 * the sidebar. Rows scroll inside their own region only.
 */

type SortKey = "plate" | "company" | "location" | "speed" | "gpsMs" | "status";

const PAGE_SIZE = 40;

export function GPSMonitor({
  vehicles,
  onSelectVehicle,
  onExport,
}: {
  vehicles: Vehicle[];
  onSelectVehicle: (plate: string) => void;
  onExport: (csv: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "plate", dir: 1 });
  const [page, setPage] = useState(0);

  const all = useMemo(
    () => gpsRows(vehicles, (plate) => {
      const v = vehicles.find((x) => x.plate === plate);
      return v ? videoProfile(v).liveChannels : 0;
    }),
    [vehicles]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    const rows = q
      ? all.filter(
          (r) =>
            r.plate.includes(q) ||
            r.company.toUpperCase().includes(q) ||
            r.location.toUpperCase().includes(q) ||
            r.grouping.toUpperCase().includes(q)
        )
      : all;
    return [...rows].sort((a, b) => {
      const { key, dir } = sort;
      const av = a[key];
      const bv = b[key];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [all, query, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Toolbar */}
      <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-navy-100 px-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-navy-400" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search vehicle, company, location…"
            aria-label="Search GPS records"
            className="h-6 w-52 pl-6 text-[10.5px]"
          />
        </div>
        <span className="text-[10px] tabular-nums text-navy-500">
          {filtered.length} record{filtered.length === 1 ? "" : "s"}
        </span>
        <button
          type="button"
          onClick={() => onExport(gpsToCsv(filtered))}
          aria-label="Export GPS table to CSV"
          className="ml-auto flex h-6 items-center gap-1 rounded-sm border border-navy-200 px-1.5 text-[10px] font-medium text-navy-700 hover:bg-navy-50"
        >
          <Download className="size-3" />
          Export Excel
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="h-6 rounded-sm border border-navy-200 px-1.5 text-[10px] font-medium text-navy-700 hover:bg-navy-50 disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-[10px] tabular-nums text-navy-500">
            {safePage + 1}/{pages}
          </span>
          <button
            type="button"
            disabled={safePage >= pages - 1}
            onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
            className="h-6 rounded-sm border border-navy-200 px-1.5 text-[10px] font-medium text-navy-700 hover:bg-navy-50 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="scroll-thin min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-[10.5px]">
          <thead className="sticky top-0 z-10 bg-navy-50">
            <tr className="border-b border-navy-200 text-left text-[9.5px] font-semibold uppercase tracking-wide text-navy-500">
              <Th label="Operate" />
              <Th label="Index" />
              <Th label="Vehicle Number" onClick={() => toggleSort("plate")} sort={sort} sortKey="plate" />
              <Th label="Company" onClick={() => toggleSort("company")} sort={sort} sortKey="company" />
              <Th label="Grouping" />
              <Th label="Lines in Operation" className="text-right" />
              <Th label="GPS Time" onClick={() => toggleSort("gpsMs")} sort={sort} sortKey="gpsMs" />
              <Th label="Longitude / Latitude" />
              <Th label="Speed" onClick={() => toggleSort("speed")} sort={sort} sortKey="speed" className="text-right" />
              <Th label="Location" onClick={() => toggleSort("location")} sort={sort} sortKey="location" />
              <Th label="Status" onClick={() => toggleSort("status")} sort={sort} sortKey="status" />
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {visible.map((r: GpsRow, i) => {
              const meta = STATUS_META[r.status];
              return (
                <tr key={r.plate} className="hover:bg-electric-50/40">
                  <td className="whitespace-nowrap px-2 py-[3px]">
                    <button
                      type="button"
                      onClick={() => onSelectVehicle(r.plate)}
                      className="rounded-sm border border-electric-200 bg-electric-50 px-1.5 py-px text-[9.5px] font-semibold text-electric-700 hover:bg-electric-100"
                    >
                      Locate
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-2 py-[3px] tabular-nums text-navy-500">{safePage * PAGE_SIZE + i + 1}</td>
                  <td className="whitespace-nowrap px-2 py-[3px] font-semibold text-navy-900">{r.plate}</td>
                  <td className="whitespace-nowrap px-2 py-[3px] text-navy-700">{r.company}</td>
                  <td className="whitespace-nowrap px-2 py-[3px] text-navy-600">{r.grouping}</td>
                  <td className="whitespace-nowrap px-2 py-[3px] text-right tabular-nums text-navy-700">{r.lines}</td>
                  <td className="whitespace-nowrap px-2 py-[3px] tabular-nums text-navy-600">{fmtDateTime(new Date(r.gpsMs).toISOString())}</td>
                  <td className="whitespace-nowrap px-2 py-[3px] tabular-nums text-navy-600">
                    {r.lng.toFixed(5)} / {r.lat.toFixed(5)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-[3px] text-right tabular-nums text-navy-700">{r.speed}</td>
                  <td className="max-w-[170px] truncate px-2 py-[3px] text-navy-700" title={r.location}>
                    {r.location}
                  </td>
                  <td className="whitespace-nowrap px-2 py-[3px]">
                    <span className={cn("inline-flex items-center gap-1 text-[10px] font-medium", meta.text)}>
                      <span className={cn("size-1.5 rounded-full", meta.dot)} />
                      {meta.label}
                    </span>
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={11} className="px-3 py-6 text-center text-[11px] text-navy-500">
                  No GPS records match this search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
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
        <button type="button" onClick={onClick} className="inline-flex items-center gap-0.5 hover:text-navy-800">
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
