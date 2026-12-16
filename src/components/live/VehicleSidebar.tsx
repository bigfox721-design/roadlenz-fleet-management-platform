import { useMemo, useState } from "react";
import { Building2, ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Search, Truck, X } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { COMPANIES } from "@/data/vehicles";
import { filterVehicles } from "@/lib/fleet";
import { STATUS_META } from "@/lib/status";
import type { CompanyName, StatusFilter, Vehicle } from "@/types/fleet";
import { cn } from "@/utils/cn";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const STATUS_TILES: { key: StatusFilter; label: string; color: string }[] = [
  { key: "all", label: "All Vehicles", color: "#0b1f3a" },
  { key: "online", label: "Online", color: STATUS_META.online.hex },
  { key: "driving", label: "Driving", color: STATUS_META.driving.hex },
  { key: "parked", label: "Parking", color: STATUS_META.parked.hex },
  { key: "offline", label: "Offline", color: STATUS_META.offline.hex },
  { key: "alarm", label: "Alarm", color: STATUS_META.alarm.hex },
];

function VehicleRow({ vehicle, selected, onSelect }: { vehicle: Vehicle; selected: boolean; onSelect: () => void }) {
  const meta = STATUS_META[vehicle.status];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "group flex w-full items-center gap-2 border-l-2 py-1.5 pl-6 pr-3 text-left transition-colors",
        selected ? "border-electric-500 bg-electric-50" : "border-transparent hover:bg-navy-50"
      )}
    >
      <Truck className={cn("size-3.5 shrink-0", meta.text)} />
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-xs font-semibold tracking-wide", selected ? "text-electric-700" : "text-navy-900")}>
          {vehicle.plate}
        </span>
        <span className="block truncate text-xs text-navy-500">
          {vehicle.location} · {vehicle.type}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        <span className={cn("flex items-center gap-1 text-xs font-medium", meta.text)}>
          <span className={cn("size-1.5 rounded-full", meta.dot)} />
          {meta.label}
        </span>
        <span className="text-xs tabular-nums text-navy-500">
          {vehicle.status === "driving" || vehicle.speed > 0 ? `${Math.round(vehicle.speed)} km/h` : "—"}
        </span>
      </span>
    </button>
  );
}

export function VehicleSidebar({ collapsed, onToggleCollapsed }: { collapsed: boolean; onToggleCollapsed: () => void }) {
  const { vehicles, counts, selectedPlate, selectVehicle, statusFilter, setStatusFilter, companyFilter, setCompanyFilter, lastUpdated } = useFleet();
  const [query, setQuery] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Partial<Record<CompanyName, boolean>>>({});

  const countFor = (key: StatusFilter) => (key === "all" ? counts.total : counts[key]);
  const filtered = useMemo(
    () => filterVehicles(vehicles, { query, status: statusFilter, company: companyFilter }),
    [vehicles, query, statusFilter, companyFilter]
  );
  const isNarrowing = query.trim() !== "" || statusFilter !== "all";

  const groups = COMPANIES.filter((c) => !companyFilter || c === companyFilter).map((company) => {
    const all = vehicles.filter((v) => v.company === company);
    const list = filtered.filter((v) => v.company === company);
    return { company, total: all.length, list };
  });

  const visibleGroups = groups.filter((g) => !isNarrowing || g.list.length > 0);
  const isOpen = (company: CompanyName) => (isNarrowing ? true : !collapsedGroups[company]);
  const toggleGroup = (company: CompanyName) => setCollapsedGroups((c) => ({ ...c, [company]: !c[company] }));

  if (collapsed) return <aside className="flex h-full w-10 shrink-0 flex-col items-center border-r border-navy-200 bg-white py-2 transition-[width] duration-200 ease-out"><button type="button" onClick={onToggleCollapsed} aria-label="Expand vehicle panel" title="Expand vehicle panel" className="flex size-8 items-center justify-center rounded text-navy-600 hover:bg-navy-50"><ChevronRight className="size-4"/></button><span className="mt-3 text-[10px] font-semibold [writing-mode:vertical-rl] text-navy-500">{counts.total} vehicles</span></aside>;

  return (
    <aside className="flex h-full w-[250px] max-w-[38vw] shrink-0 flex-col border-r border-navy-200 bg-white transition-[width] duration-200 ease-out">
      {/* Heading */}
      <div className="border-b border-navy-100 px-3 pb-2.5 pt-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-navy-900">Live Fleet</h2>
            <p className="text-xs text-navy-500">
              {filtered.length} of {vehicles.length} vehicles shown
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-navy-500" title={`Feed updated ${lastUpdated.toLocaleTimeString()}`}>
            <RefreshCw className="size-3 text-st-online" />
            <span className="tabular-nums">{lastUpdated.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          <button type="button" onClick={onToggleCollapsed} aria-label="Collapse vehicle panel" title="Collapse vehicle panel" className="flex size-6 shrink-0 items-center justify-center rounded text-navy-500 hover:bg-navy-50"><ChevronLeft className="size-4"/></button>
        </div>

        {/* Search */}
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-navy-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search registration no."
            aria-label="Search registration number"
            className="pl-8 pr-8 uppercase placeholder:normal-case"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700" aria-label="Clear search">
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Status filters */}
        <div className="mt-2.5 grid grid-cols-3 gap-1">
          {STATUS_TILES.map((t) => {
            const active = statusFilter === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatusFilter(t.key)}
                aria-pressed={active}
                className={cn(
                  "flex flex-col items-start rounded border px-2 py-1 text-left transition-colors",
                  active ? "border-electric-500 bg-electric-50" : "border-navy-200 bg-white hover:border-navy-300"
                )}
              >
                <span className="flex items-center gap-1 text-xs font-medium text-navy-500">
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: t.color }} />
                  {t.label}
                </span>
                <span className={cn("text-sm font-semibold tabular-nums", active ? "text-electric-700" : "text-navy-900")}>{countFor(t.key)}</span>
              </button>
            );
          })}
        </div>

        {companyFilter && (
          <div className="mt-2 flex items-center justify-between rounded bg-navy-50 px-2 py-1 text-xs">
            <span className="text-navy-700">
              Company: <span className="font-semibold">{companyFilter}</span>
            </span>
            <button type="button" onClick={() => setCompanyFilter(null)} className="font-semibold text-electric-600 hover:underline">
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Company groups */}
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto py-1">
        {visibleGroups.length === 0 && (
          <div className="px-4 py-8 text-center">
            <p className="text-xs text-navy-500">No vehicles match the current filters.</p>
            <Button
              variant="link"
              size="xs"
              className="mt-1"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
                setCompanyFilter(null);
              }}
            >
              Reset filters
            </Button>
          </div>
        )}
        {visibleGroups.map(({ company, total, list }) => {
          const open = isOpen(company);
          return (
            <section key={company} className="border-b border-navy-100 last:border-b-0">
              <button
                type="button"
                onClick={() => toggleGroup(company)}
                aria-expanded={open}
                className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-navy-50"
              >
                {open ? <ChevronDown className="size-3.5 text-navy-500" /> : <ChevronRight className="size-3.5 text-navy-500" />}
                <Building2 className="size-3.5 text-navy-500" />
                <span className="flex-1 text-xs font-semibold text-navy-900">{company}</span>
                <span className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-navy-700">
                  {isNarrowing ? `${list.length}/${total}` : total}
                </span>
              </button>
              {open && (
                <div className="pb-1">
                  {list.length === 0 ? (
                    <p className="py-1.5 pl-9 text-xs text-navy-400">No matching vehicles</p>
                  ) : (
                    list.map((v) => (
                      <VehicleRow key={v.plate} vehicle={v} selected={v.plate === selectedPlate} onSelect={() => selectVehicle(v.plate, { fly: true })} />
                    ))
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="border-t border-navy-100 px-3 py-2 text-xs leading-snug text-navy-500">
        Simulated GPS feed · {counts.total} units · demo data
      </div>
    </aside>
  );
}
