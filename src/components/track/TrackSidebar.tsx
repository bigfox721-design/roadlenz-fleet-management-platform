import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, Search, Truck, X } from "lucide-react";
import type { CompanyName, Vehicle, VehicleStatus } from "@/types/fleet";
import { COMPANIES } from "@/data/vehicles";
import { STATUS_META } from "@/lib/status";
import { vehicleStatusDisplay } from "@/lib/vehicleStatusDisplay";
import { cn } from "@/utils/cn";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TruckThumbnail } from "@/components/common/TruckThumbnail";

interface TrackSidebarProps {
  vehicles: Vehicle[];
  selectedPlate: string;
  onSelect: (plate: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

/** Compact selected-vehicle card pinned to the bottom of the sidebar. */
function SelectedVehicleCard({ vehicle }: { vehicle: Vehicle }) {
  return (
    <div className="shrink-0 border-t border-navy-200 p-2">
      <div className="flex items-center gap-2 rounded-md border border-navy-200 bg-white px-2 py-1.5">
        <div className="h-8 w-12 shrink-0 overflow-hidden rounded border border-navy-200 bg-navy-50">
          <TruckThumbnail className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: STATUS_META[vehicle.status].hex }} />
            <span className="truncate text-[12px] font-bold text-navy-900">{vehicle.plate}</span>
            <StatusBadge status={vehicle.status} className="ml-auto h-4 gap-1 px-1 text-[10px]" />
          </div>
          <p className={cn("whitespace-normal text-[11px] leading-4", STATUS_META[vehicle.status].text)} title={vehicleStatusDisplay(vehicle)}>
            {vehicleStatusDisplay(vehicle)}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Track module vehicle selection sidebar: search, status counts, company groups
 * and per-vehicle rows. Uses the same fleet data and selection callback as the
 * Live Fleet sidebar, but is laid out for the Track reference.
 */
export function TrackSidebar({ vehicles, selectedPlate, onSelect, collapsed, onToggleCollapsed }: TrackSidebarProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<VehicleStatus | null>(null);
  /* Start with the selected vehicle's company expanded so the current
     selection is visible without extra clicks. */
  const [openCompanies, setOpenCompanies] = useState<Partial<Record<CompanyName, boolean>>>(() => {
    const current = vehicles.find((v) => v.plate === selectedPlate);
    return current ? { [current.company]: true } : {};
  });
  const [allOpen, setAllOpen] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase().replace(/\s+/g, "");
    return vehicles.filter((v) => (!q || v.plate.includes(q) || v.deviceNo.includes(q)) && (!statusFilter || v.status === statusFilter));
  }, [vehicles, query, statusFilter]);

  const selected = vehicles.find((v) => v.plate === selectedPlate) ?? vehicles[0];
  const statusOrder: VehicleStatus[] = ["online", "driving", "parked", "offline", "alarm"];
  const countBy = (s: VehicleStatus) => vehicles.filter((v) => v.status === s).length;

  if (collapsed) {
    return (
      <aside className="flex w-10 shrink-0 flex-col items-center gap-2 border-r border-navy-200 bg-white py-3">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label="Expand vehicle selection"
          title="Expand vehicle selection"
          className="flex size-7 items-center justify-center rounded text-navy-600 hover:bg-navy-100"
        >
          <ChevronsRight className="size-4" />
        </button>
        <span className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-navy-500 [writing-mode:vertical-rl]">
          Vehicle Selection
        </span>
      </aside>
    );
  }

  return (
    <aside className="flex w-[clamp(240px,17.25vw,288px)] shrink-0 flex-col border-r border-navy-200 bg-white">
      <div className="shrink-0 border-b border-navy-100 px-3 pb-2 pt-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-navy-900">Vehicle Selection</h2>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Collapse vehicle selection"
            title="Collapse vehicle selection"
            className="flex size-6 items-center justify-center rounded text-navy-500 hover:bg-navy-100 hover:text-navy-800"
          >
            <ChevronsLeft className="size-4" />
          </button>
        </div>

        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-navy-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search registration no."
            aria-label="Search registration number"
            className="h-8 pl-8 pr-8 text-[11px] uppercase placeholder:normal-case placeholder:text-[11px]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto py-1">
        {/* All vehicles */}
        <section className="border-b border-navy-100">
          <button
            type="button"
            onClick={() => setAllOpen((o) => !o)}
            aria-expanded={allOpen}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-navy-50"
          >
            {allOpen ? <ChevronDown className="size-3.5 text-navy-500" /> : <ChevronRight className="size-3.5 text-navy-500" />}
            <Truck className="size-3.5 text-navy-500" />
            <span className="flex-1 text-[11px] font-semibold text-navy-900">Vehicle Status</span>
            <span className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-navy-700">
              {filtered.length}
            </span>
          </button>
          {allOpen && (
            <div className="grid grid-cols-3 gap-1.5 px-3 pb-2">
              <button type="button" aria-pressed={!statusFilter} onClick={() => setStatusFilter(null)} className={cn("flex min-w-0 flex-col rounded border px-1.5 py-1 text-left", !statusFilter ? "border-electric-300 bg-electric-50" : "border-navy-200")}><span className="min-h-6 text-[10px] leading-3 text-navy-600">All Vehicles</span><span className="text-[12px] font-bold tabular-nums text-navy-900">{vehicles.length}</span></button>
              {statusOrder.map((s) => (
                <button key={s} type="button" aria-pressed={statusFilter === s} onClick={() => setStatusFilter((current) => current === s ? null : s)} className={cn("flex min-w-0 flex-col rounded border px-1.5 py-1 text-left", statusFilter === s ? "border-electric-300 bg-electric-50" : "border-navy-200")}>
                  <span className="flex min-h-6 items-center gap-1 truncate text-[10px] text-navy-600"><span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: STATUS_META[s].hex }} />{STATUS_META[s].label}</span><span className="text-[12px] font-bold tabular-nums text-navy-900">{countBy(s)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Company groups */}
        {COMPANIES.map((company) => {
          const all = vehicles.filter((v) => v.company === company);
          const list = filtered.filter((v) => v.company === company);
          if (query.trim() && list.length === 0) return null;
          const open = query.trim() ? true : Boolean(openCompanies[company]);
          return (
            <section key={company} className="border-b border-navy-100 last:border-b-0">
              <button
                type="button"
                onClick={() => setOpenCompanies((c) => ({ ...c, [company]: !c[company] }))}
                aria-expanded={open}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-navy-50"
              >
                {open ? <ChevronDown className="size-3.5 text-navy-500" /> : <ChevronRight className="size-3.5 text-navy-500" />}
                <span className="flex-1 text-[11px] font-semibold uppercase tracking-wide text-navy-900">{company}</span>
                <span className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-navy-700">
                  {all.length}
                </span>
              </button>
              {open && (
                <div className="pb-1">
                  {list.length === 0 ? (
                    <p className="py-1.5 pl-9 text-[11px] text-navy-400">No matching vehicles</p>
                  ) : (
                    list.map((v) => {
                      const isSelected = v.plate === selected?.plate;
                      return (
                        <button
                          key={v.plate}
                          type="button"
                          onClick={() => onSelect(v.plate)}
                          aria-current={isSelected ? "true" : undefined}
                          className={cn(
                            "flex w-full items-center gap-2 border-l-2 py-1.5 pl-6 pr-3 text-left transition-colors",
                            isSelected ? "border-electric-500 bg-electric-50" : "border-transparent hover:bg-navy-50"
                          )}
                        >
                          <Truck className={cn("size-3.5 shrink-0", STATUS_META[v.status].text)} />
                          <span className="min-w-0 flex-1">
                            <span className={cn("block truncate text-[12px] font-semibold", isSelected ? "text-electric-700" : "text-navy-900")}>
                              {v.plate}
                            </span>
                            <span className={cn("block whitespace-normal text-[11px] leading-4", STATUS_META[v.status].text)} title={vehicleStatusDisplay(v)}>
                              {vehicleStatusDisplay(v)}
                            </span>
                          </span>
                          <span className={cn("size-1.5 shrink-0 rounded-full", STATUS_META[v.status].dot)} />
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {selected && <SelectedVehicleCard vehicle={selected} />}
    </aside>
  );
}
