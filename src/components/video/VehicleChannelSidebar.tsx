import { useMemo, useState } from "react";
import { Building2, ChevronDown, ChevronRight, Search } from "lucide-react";
import type { CompanyName, StatusFilter, Vehicle } from "@/types/fleet";
import { COMPANIES } from "@/data/vehicles";
import { videoProfile, type CameraId } from "@/data/videoCameras";
import { cn } from "@/utils/cn";
import { VehicleTree } from "./VehicleTree";
import { Input } from "@/components/ui/input";

/*
 * LEFT NAVIGATOR — company / vehicle / channel tree.
 *
 * Three levels: company → vehicle → camera channel. Channels are only rendered
 * once the vehicle is expanded, and a channel is only selectable when it is
 * actually reporting, so the tree advertises exactly what can be watched.
 */

/** Status filters required by the module. "noVideo" is a derived filter. */
type VideoFilter = StatusFilter | "noVideo";

const FILTERS: { key: VideoFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "online", label: "Online" },
  { key: "driving", label: "Driving" },
  { key: "parked", label: "Parking" },
  { key: "noVideo", label: "No GPS" },
  { key: "alarm", label: "Alarm" },
  { key: "offline", label: "Offline" },
];

export interface SelectedCamera {
  plate: string;
  channel: CameraId;
}

interface Props {
  vehicles: Vehicle[];
  /** Camera currently picked in the tree, pending assignment to a panel. */
  selected: SelectedCamera | null;
  onSelectCamera: (camera: SelectedCamera | null) => void;
  /** Cameras already on the wall, so the tree can mark them. */
  onWall: Set<string>;
  /** Plates ticked in the tree (does NOT start video). */
  checked: Set<string>;
  onToggleChecked: (plate: string) => void;
  onSetChecked: (plates: string[], checked: boolean) => void;
  /** Vehicle highlighted from the map. */
  focusedPlate: string | null;
  onFocusVehicle: (plate: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export function VehicleChannelSidebar({
  vehicles,
  selected,
  onSelectCamera,
  onWall,
  checked,
  onToggleChecked,
  onSetChecked,
  focusedPlate,
  onFocusVehicle,
  collapsed: isCollapsed,
  onToggleCollapsed,
}: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<VideoFilter>("all");
  const [collapsedCompanies, setCollapsed] = useState<Partial<Record<CompanyName, boolean>>>({});
  const [expandedVehicles, setExpandedVehicles] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase().replace(/\s+/g, "");
    return vehicles
      .filter((v) => {
        if (q) {
          const plate = v.plate.toUpperCase().replace(/\s+/g, "");
          const company = v.company.toUpperCase().replace(/\s+/g, "");
          const type = v.type.toUpperCase().replace(/\s+/g, "");
          if (!plate.includes(q) && !v.deviceNo.includes(q) && !company.includes(q) && !type.includes(q)) return false;
        }
        if (filter === "all") return true;
        if (filter === "noVideo") {
          /* "No GPS": offline, or online with no usable camera. */
          const prof = videoProfile(v);
          return v.satellites <= 0;
        }
        return v.status === filter;
      })
      .sort((a, b) => a.plate.localeCompare(b.plate));
  }, [vehicles, query, filter]);

  /** Chip counts, using the same predicate as the filter itself. */
  const countFor = (key: VideoFilter) =>
    vehicles.filter((v) => {
      if (key === "all") return true;
      if (key === "noVideo") {
        const prof = videoProfile(v);
        return v.satellites <= 0;
      }
      return v.status === key;
    }).length;

  const narrowing = query.trim() !== "" || filter !== "all";

  const groups = COMPANIES.map((company) => {
    const all = vehicles.filter((v) => v.company === company);
    const list = filtered.filter((v) => v.company === company);
    return {
      company,
      list,
      total: all.length,
    };
  }).filter((g) => !narrowing || g.list.length > 0);

  const visiblePlates = useMemo(() => filtered.map((v) => v.plate), [filtered]);
  const allChecked = visiblePlates.length > 0 && visiblePlates.every((p) => checked.has(p));
  const someChecked = visiblePlates.some((p) => checked.has(p));

  const toggleCompany = (c: CompanyName) => setCollapsed((s) => ({ ...s, [c]: !s[c] }));
  const toggleVehicle = (plate: string) =>
    setExpandedVehicles((s) => {
      const next = new Set(s);
      if (next.has(plate)) next.delete(plate);
      else next.add(plate);
      return next;
    });

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col border-r border-navy-200 bg-white transition-[width] duration-200",
        isCollapsed ? "w-[34px]" : "w-[270px]"
      )}
    >
      {isCollapsed ? (
        /* Collapsed rail: just the expand control, so the tree keeps no width. */
        <div className="flex h-full flex-col items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Expand vehicle navigator"
            title="Expand navigator"
            className="flex size-6 items-center justify-center rounded-sm border border-navy-200 text-navy-600 hover:bg-navy-50 [&_svg]:size-3.5"
          >
            <ChevronRight />
          </button>
          <span className="select-none text-xs font-semibold uppercase tracking-widest text-navy-400 [writing-mode:vertical-rl]">
            Vehicles
          </span>
        </div>
      ) : (
      <>
      {/* Heading + search */}
      <div className="shrink-0 border-b border-navy-100 px-3 pb-2 pt-2.5">
        <div className="mb-2 flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-sm border border-navy-200 bg-navy-50 text-navy-600">
            <Building2 className="size-3.5" />
          </span>
          <h2 className="text-base font-semibold text-navy-900">All Companies</h2>
          <span className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-navy-600">
            {vehicles.length}
          </span>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Collapse vehicle navigator"
            title="Collapse navigator"
            className="ml-auto flex size-5 items-center justify-center rounded-sm text-navy-500 hover:bg-navy-50 [&_svg]:size-4"
          >
            <ChevronDown />
          </button>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-navy-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company or vehicle..."
            aria-label="Search company or vehicle registration"
            className="h-8 pl-7 text-xs"
          />
        </div>
      </div>

      {/* Status filters — two rows of chips with live counts, as in the reference */}
      <div className="shrink-0 space-y-1.5 border-b border-navy-100 px-3 py-2">
        {[
          ["all", "online", "driving", "parked"],
          ["noVideo", "alarm", "offline"],
        ].map((row, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-4 gap-1">
            {row.map((key) => {
              const f = FILTERS.find((x) => x.key === key)!;
              const count = countFor(key as VideoFilter);
              const dot =
                key === "all"
                  ? "bg-electric-500"
                  : key === "online"
                    ? "bg-st-online"
                    : key === "driving"
                      ? "bg-st-driving"
                      : key === "parked"
                        ? "bg-st-parked"
                        : key === "alarm"
                          ? "bg-st-alarm"
                          : "bg-st-offline";
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  aria-pressed={filter === f.key}
                  data-filter={f.key}
                  title={`Show ${f.label.toLowerCase()} vehicles (${count})`}
                  className={cn(
                    "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded border px-0.5 py-1 text-[10px] font-medium leading-3 transition-colors",
                    filter === f.key
                      ? "border-electric-400 bg-electric-50 text-electric-700"
                      : "border-navy-200 bg-white text-navy-700 hover:bg-navy-50"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1 whitespace-nowrap">
                    <span className={cn("size-1.5 shrink-0 rounded-full", dot)} />
                    <span className="truncate">{f.label}</span>
                  </span>
                  <span className="text-[10px] leading-3 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Select all */}
      <label className="flex shrink-0 cursor-pointer items-center gap-2 border-b border-navy-200 bg-white px-3 py-2 text-xs font-medium text-navy-700 hover:bg-navy-50">
        <input
          type="checkbox"
          checked={allChecked}
          ref={(el) => {
            if (el) el.indeterminate = !allChecked && someChecked;
          }}
          onChange={() => onSetChecked(visiblePlates, !allChecked)}
          className="size-3.5 accent-electric-500"
        />
        Select all filtered
        <span className="ml-auto rounded-sm bg-navy-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-navy-600" title="Selected / filtered vehicles">
          {checked.size}/{visiblePlates.length}
        </span>
      </label>

      {/* Tree */}
      <VehicleTree
        groups={groups}
        narrowing={narrowing}
        collapsedCompanies={collapsedCompanies}
        onToggleCompany={toggleCompany}
        expandedVehicles={expandedVehicles}
        onToggleVehicle={toggleVehicle}
        onFocusVehicle={onFocusVehicle}
        checked={checked}
        onToggleChecked={onToggleChecked}
        onSetChecked={onSetChecked}
        selected={selected}
        onSelectCamera={onSelectCamera}
        onWall={onWall}
        focusedPlate={focusedPlate}
      />
      </>
      )}
    </aside>
  );
}

