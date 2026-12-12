import { useMemo, useState } from "react";
import {
  Building2,
  Camera,
  CameraOff,
  ChevronDown,
  ChevronRight,
  Search,
  Truck,
  Video,
  VideoOff,
} from "lucide-react";
import type { CompanyName, StatusFilter, Vehicle } from "@/types/fleet";
import { COMPANIES } from "@/data/vehicles";
import { STATUS_META } from "@/lib/status";
import { CAPABILITY_META, CHANNEL_HEALTH_META, videoProfile, type CameraId } from "@/data/videoCameras";
import { cn } from "@/utils/cn";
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
}

const cameraKey = (plate: string, channel: CameraId) => `${plate}:${channel}`;

function ChannelRow({
  channel,
  label,
  health,
  selected,
  onWall,
  onSelect,
}: {
  channel: CameraId;
  label: string;
  health: "online" | "disconnected" | "no-signal";
  selected: boolean;
  onWall: boolean;
  onSelect: () => void;
}) {
  const meta = CHANNEL_HEALTH_META[health];
  const disabled = health !== "online";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      title={disabled ? `${label} — ${meta.label}` : `${label} — assign to a panel`}
      className={cn(
        "flex w-full items-center gap-1.5 py-[3px] pl-12 pr-2 text-left text-[10px] transition-colors",
        disabled ? "cursor-not-allowed opacity-45" : "hover:bg-navy-50",
        selected && "bg-electric-50"
      )}
    >
      {disabled ? <CameraOff className="size-3 shrink-0 text-navy-400" /> : <Camera className="size-3 shrink-0 text-electric-500" />}
      <span className={cn("w-[26px] shrink-0 font-semibold tabular-nums", selected ? "text-electric-700" : "text-navy-700")}>
        {channel}
      </span>
      <span className="min-w-0 flex-1 truncate text-navy-600">{label}</span>
      {onWall && !disabled && (
        <span className="shrink-0 rounded-sm bg-electric-500 px-1 text-[8px] font-bold text-white">ON WALL</span>
      )}
      {!onWall && (
        <span className={cn("flex size-1.5 shrink-0 rounded-full", meta.dot)} title={meta.label} />
      )}
    </button>
  );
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
}: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<VideoFilter>("all");
  const [collapsedCompanies, setCollapsed] = useState<Partial<Record<CompanyName, boolean>>>({});
  const [expandedVehicles, setExpandedVehicles] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase().replace(/\s+/g, "");
    return vehicles
      .filter((v) => {
        if (q && !v.plate.includes(q) && !v.deviceNo.includes(q)) return false;
        if (filter === "all") return true;
        if (filter === "noVideo") {
          /* "No GPS": offline, or online with no usable camera. */
          const prof = videoProfile(v);
          return prof.capability === "offline" || prof.capability === "no-video";
        }
        return v.status === filter;
      })
      .sort((a, b) => a.plate.localeCompare(b.plate));
  }, [vehicles, query, filter]);

  const narrowing = query.trim() !== "" || filter !== "all";

  const groups = COMPANIES.map((company) => {
    const list = filtered.filter((v) => v.company === company);
    const total = vehicles.filter((v) => v.company === company).length;
    return { company, list, total };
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
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-navy-200 bg-white">
      {/* Heading + search */}
      <div className="shrink-0 border-b border-navy-100 px-3 pb-2 pt-2.5">
        <div className="mb-1.5 flex items-center gap-1.5">
          <Building2 className="size-3.5 text-navy-500" />
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-navy-700">All Companies</h2>
          <span className="ml-auto rounded-sm bg-navy-100 px-1.5 text-[10px] font-semibold tabular-nums text-navy-600">
            {filtered.length}
          </span>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-navy-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company or vehicle…"
            aria-label="Search company or vehicle registration"
            className="h-7 pl-7 text-[11px]"
          />
        </div>
      </div>

      {/* Status filters */}
      <div className="shrink-0 border-b border-navy-100 px-2 py-1.5">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={cn(
                "rounded-sm border px-1.5 py-[2px] text-[10px] font-medium transition-colors",
                filter === f.key
                  ? "border-electric-500 bg-electric-50 text-electric-700"
                  : "border-navy-200 text-navy-600 hover:bg-navy-50"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Select all */}
      <label className="flex shrink-0 cursor-pointer items-center gap-1.5 border-b border-navy-100 px-3 py-1.5 text-[10px] font-medium text-navy-700 hover:bg-navy-50">
        <input
          type="checkbox"
          checked={allChecked}
          ref={(el) => {
            if (el) el.indeterminate = !allChecked && someChecked;
          }}
          onChange={() => onSetChecked(visiblePlates, !allChecked)}
          className="size-3 accent-electric-500"
        />
        Select all filtered
        {checked.size > 0 && <span className="ml-auto tabular-nums text-electric-600">{checked.size} selected</span>}
      </label>

      {/* Tree */}
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        {groups.length === 0 && (
          <p className="px-3 py-6 text-center text-[11px] text-navy-500">No vehicles match this filter.</p>
        )}
        {groups.map(({ company, list, total }) => {
          const open = narrowing ? true : !collapsedCompanies[company];
          return (
            <div key={company}>
              <button
                type="button"
                onClick={() => toggleCompany(company)}
                aria-expanded={open}
                className="flex w-full items-center gap-1.5 border-b border-navy-100 bg-navy-50/70 px-3 py-1.5 text-left hover:bg-navy-100"
              >
                {open ? <ChevronDown className="size-3 shrink-0 text-navy-500" /> : <ChevronRight className="size-3 shrink-0 text-navy-500" />}
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-navy-800">{company}</span>
                <span className="shrink-0 text-[10px] tabular-nums text-navy-500">
                  {list.length}/{total}
                </span>
              </button>

              {open &&
                list.map((v) => {
                  const prof = videoProfile(v);
                  const cap = CAPABILITY_META[prof.capability];
                  const expanded = expandedVehicles.has(v.plate);
                  const isFocused = focusedPlate === v.plate;
                  return (
                    <div key={v.plate} className={cn(isFocused && "bg-electric-50/60")}>
                      <div className="flex items-start gap-1 pl-2 pr-2 hover:bg-navy-50">
                        <input
                          type="checkbox"
                          checked={checked.has(v.plate)}
                          onChange={() => onToggleChecked(v.plate)}
                          aria-label={`Select ${v.plate}`}
                          className="mt-[7px] size-3 shrink-0 accent-electric-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            toggleVehicle(v.plate);
                            onFocusVehicle(v.plate);
                          }}
                          aria-expanded={expanded}
                          className="flex min-w-0 flex-1 items-start gap-1 py-1 text-left"
                        >
                          {expanded ? (
                            <ChevronDown className="mt-0.5 size-3 shrink-0 text-navy-400" />
                          ) : (
                            <ChevronRight className="mt-0.5 size-3 shrink-0 text-navy-400" />
                          )}
                          <Truck className={cn("mt-0.5 size-3 shrink-0", STATUS_META[v.status].text)} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1">
                              <span className={cn("truncate text-[11px] font-semibold", isFocused ? "text-electric-700" : "text-navy-900")}>
                                {v.plate}
                              </span>
                              {prof.capability === "capable" && <Video className="size-3 shrink-0 text-green-600" />}
                              {prof.capability === "partial" && <Video className="size-3 shrink-0 text-orange-500" />}
                              {prof.capability === "no-video" && <VideoOff className="size-3 shrink-0 text-navy-400" />}
                              {prof.capability === "offline" && <VideoOff className="size-3 shrink-0 text-slate-400" />}
                            </span>
                            <span className="block truncate text-[9.5px] leading-3 text-navy-500">
                              {v.type} · {v.location}
                            </span>
                            <span className={cn("mt-px flex items-center gap-1 text-[9px] font-medium", cap.text)}>
                              <span className={cn("size-1.5 rounded-full", cap.dot)} />
                              {STATUS_META[v.status].label} · {cap.label}
                              {prof.capability !== "offline" && ` (${prof.liveChannels}/${prof.channels.length})`}
                            </span>
                          </span>
                        </button>
                      </div>

                      {expanded && (
                        <div className="pb-1">
                          {prof.channels.map((c) => (
                            <ChannelRow
                              key={c.id}
                              channel={c.id}
                              label={c.label}
                              health={c.health}
                              selected={selected?.plate === v.plate && selected?.channel === c.id}
                              onWall={onWall.has(cameraKey(v.plate, c.id))}
                              onSelect={() => onSelectCamera({ plate: v.plate, channel: c.id })}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
