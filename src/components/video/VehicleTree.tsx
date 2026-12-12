import { ChevronDown, ChevronRight, Truck, VideoOff } from "lucide-react";
import type { CompanyName, Vehicle } from "@/types/fleet";
import { STATUS_META } from "@/lib/status";
import { CAPABILITY_META, videoProfile } from "@/data/videoCameras";
import { cn } from "@/utils/cn";
import { CameraChannelList } from "./CameraChannelList";
import type { SelectedCamera } from "./VehicleChannelSidebar";

/*
 * VEHICLE TREE
 *
 * Company → vehicle → channel. Companies are derived from the data (never
 * hardcoded) and each header shows the filtered/total count plus online and
 * offline tallies. The per-vehicle checkbox only marks the vehicle for bulk
 * actions — ticking it never starts a stream.
 */

export interface CompanyGroup {
  company: CompanyName;
  list: Vehicle[];
  total: number;
  online: number;
  offline: number;
}

interface Props {
  groups: CompanyGroup[];
  narrowing: boolean;
  collapsedCompanies: Partial<Record<CompanyName, boolean>>;
  onToggleCompany: (company: CompanyName) => void;
  expandedVehicles: Set<string>;
  onToggleVehicle: (plate: string) => void;
  onFocusVehicle: (plate: string) => void;
  checked: Set<string>;
  onToggleChecked: (plate: string) => void;
  onSetChecked: (plates: string[], value: boolean) => void;
  selected: SelectedCamera | null;
  onSelectCamera: (camera: SelectedCamera) => void;
  onWall: Set<string>;
  focusedPlate: string | null;
}

export function VehicleTree({
  groups,
  narrowing,
  collapsedCompanies,
  onToggleCompany,
  expandedVehicles,
  onToggleVehicle,
  onFocusVehicle,
  checked,
  onToggleChecked,
  onSetChecked,
  selected,
  onSelectCamera,
  onWall,
  focusedPlate,
}: Props) {
  return (
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
    {groups.length === 0 && (
      <p className="px-3 py-6 text-center text-[11px] text-navy-500">No vehicles match this filter.</p>
    )}
    {groups.map(({ company, list, total, online, offline }) => {
      const open = narrowing ? true : !collapsedCompanies[company];
      return (
        <div key={company}>
          <div className="group flex items-center gap-1 border-b border-navy-100 bg-white pr-2 hover:bg-navy-50">
            <button
              type="button"
              onClick={() => onToggleCompany(company)}
              aria-expanded={open}
              aria-label={`${company} group`}
              className="flex min-w-0 flex-1 items-center gap-1.5 py-2 pl-3 text-left"
            >
              {open ? (
                <ChevronDown className="size-3.5 shrink-0 text-navy-500" />
              ) : (
                <ChevronRight className="size-3.5 shrink-0 text-navy-500" />
              )}
              <span className="min-w-0 shrink-0 truncate text-[12px] font-semibold text-navy-800">{company}</span>
              <span className="ml-auto shrink-0 pl-1 text-[9.5px] tabular-nums text-navy-500" title="Online / offline in this company">
                <span className="text-green-700">{online} on</span>
                <span className="mx-0.5 text-navy-300">·</span>
                <span className="text-slate-500">{offline} off</span>
              </span>
            </button>
            <span
              className="shrink-0 rounded-sm bg-navy-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-navy-600"
              title="Filtered / total vehicles"
            >
              {list.length}/{total}
            </span>
            <button
              type="button"
              onClick={() => onSetChecked(list.map((v) => v.plate), !list.every((v) => checked.has(v.plate)))}
              aria-label={`Select all vehicles in ${company}`}
              title="Select all vehicles in this company"
              className="shrink-0 rounded-sm border border-navy-200 bg-white px-1 text-[8.5px] font-semibold text-navy-600 opacity-0 transition-opacity hover:bg-navy-50 focus:opacity-100 group-hover:opacity-100"
            >
              ALL
            </button>
          </div>

          {open &&
            list.map((v) => {
              const prof = videoProfile(v);
              const cap = CAPABILITY_META[prof.capability];
              const expanded = expandedVehicles.has(v.plate);
              const isFocused = focusedPlate === v.plate;
              return (
                <div
                  key={v.plate}
                  data-vehicle-block={v.plate}
                  className={cn("border-b border-navy-100/70 last:border-b-0", isFocused && "bg-electric-50/70")}
                >
                  <div className="group flex items-start gap-1.5 pl-3 pr-2 hover:bg-navy-50">
                    <input
                      type="checkbox"
                      checked={checked.has(v.plate)}
                      onChange={() => onToggleChecked(v.plate)}
                      aria-label={`Select ${v.plate}`}
                      className="mt-[9px] size-3 shrink-0 accent-electric-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onToggleVehicle(v.plate);
                        onFocusVehicle(v.plate);
                      }}
                      aria-expanded={expanded}
                      data-vehicle-row={v.plate}
                      data-expand="1"
                      className="flex min-w-0 flex-1 items-start gap-1.5 py-1.5 text-left"
                    >
                      {expanded ? (
                        <ChevronDown className="mt-0.5 size-3 shrink-0 text-navy-400" />
                      ) : (
                        <ChevronRight className="mt-0.5 size-3 shrink-0 text-navy-400" />
                      )}
                      <Truck className={cn("mt-0.5 size-4 shrink-0", STATUS_META[v.status].text)} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1">
                          <span className={cn("truncate text-[12.5px] font-semibold", isFocused ? "text-electric-700" : "text-navy-900")}>
                            {v.plate}
                          </span>
                          {prof.capability === "no-video" && <VideoOff className="size-3 shrink-0 text-navy-400" />}
                          {prof.capability === "offline" && <VideoOff className="size-3 shrink-0 text-slate-400" />}
                        </span>
                        <span className="mt-px block truncate text-[10px] leading-3 text-navy-500">
                          {v.location} · {v.type}
                        </span>
                      </span>
                      <span
                        className={cn("mt-1 size-2 shrink-0 rounded-full", cap.dot)}
                        title={`${STATUS_META[v.status].label} · ${cap.label}`}
                      />
                    </button>
                  </div>

                  {expanded && (
                    <CameraChannelList
                      plate={v.plate}
                      channels={prof.channels}
                      selectedChannel={selected?.plate === v.plate ? selected.channel : null}
                      onWall={onWall}
                      onSelect={(plate, channel) => onSelectCamera({ plate, channel })}
                    />
                  )}
                </div>
              );
            })}
        </div>
      );
    })}
  </div>
  );
}
