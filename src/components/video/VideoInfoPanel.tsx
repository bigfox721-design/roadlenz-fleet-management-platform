import { CalendarClock, ChevronDown, ChevronUp, ListChecks, MapPin, Maximize2, Terminal, Truck } from "lucide-react";
import { cn } from "@/utils/cn";
import { GPSMonitor } from "./GPSMonitor";
import { MediaFiles } from "./MediaFiles";
import { CommandTracking } from "./CommandTracking";
import { EventLogs } from "./EventLogs";
import { STATUS_META } from "@/lib/status";
import type { Vehicle } from "@/types/fleet";
import type { VehicleScope } from "@/data/videoSelection";
import type { CommandRecord } from "@/data/videoDemo";

/*
 * BOTTOM INFORMATION PANEL
 *
 * Three heights, all controlled by the operator:
 *
 *   collapsed  tab strip only — one 28px row, so the cameras take everything
 *   normal     the height the horizontal divider is dragged to
 *   expanded   fills the workspace below the toolbar, for investigation
 *
 * The selected-vehicle header rides in the tab strip itself, so a collapsed
 * panel still tells you whose data the cameras belong to. Tabs and the table
 * scroll internally; the panel itself never scrolls.
 */

export const INFO_TABS = [
  { key: "gps", label: "GPS Monitor", icon: MapPin },
  { key: "media", label: "Media Files", icon: CalendarClock },
  { key: "commands", label: "Command Tracking", icon: Terminal },
  { key: "events", label: "Event Logs", icon: ListChecks },
] as const;

export type InfoTab = (typeof INFO_TABS)[number]["key"];

interface Props {
  vehicles: Vehicle[];
  scope: VehicleScope;
  commands: CommandRecord[];
  onCommands: (next: CommandRecord[]) => void;
  tab: InfoTab;
  onTab: (t: InfoTab) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  onExport: (csv: string, rowCount: number, plate: string | null) => void;
  /** Share of the space below the toolbar when neither collapsed nor expanded. */
  heightPct: number;
}

export function VideoInfoPanel({
  vehicles,
  scope,
  commands,
  onCommands,
  tab,
  onTab,
  collapsed,
  onToggleCollapsed,
  expanded,
  onToggleExpanded,
  onExport,
  heightPct,
}: Props) {
  const vehicle = vehicles[0];

  return (
    <div
      className="flex shrink-0 flex-col border-t border-navy-200 bg-white"
      style={{
        /* Expanded takes three quarters of the column; the cameras keep the rest. */
        height: collapsed ? 28 : expanded ? undefined : `${heightPct}%`,
        flex: expanded ? "3 1 0%" : "0 0 auto",
      }}
    >
      {/* ---- Tab strip + selected-vehicle context + collapse control ---- */}
      <div className="flex h-7 shrink-0 items-center gap-0.5 border-b border-navy-200 bg-white px-2">
        {INFO_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                onTab(t.key);
                if (collapsed) onToggleCollapsed();
              }}
              aria-selected={tab === t.key}
              role="tab"
              title={`${t.label} for the selected vehicle`}
              className={cn(
                "flex h-full items-center gap-1 border-b-2 px-2 text-[11px] font-semibold transition-colors [&_svg]:size-3.5",
                tab === t.key
                  ? "border-electric-500 text-electric-600"
                  : "border-transparent text-navy-600 hover:text-navy-900"
              )}
            >
              <Icon />
              <span className="hidden md:inline">{t.label}</span>
            </button>
          );
        })}

        {/* Selected vehicle context stays visible even when collapsed. */}
        <span className="ml-2 flex min-w-0 items-center gap-1.5 border-l border-navy-200 pl-2">
          {scope.plates.length === 0 ? (
            <span className="truncate text-[10.5px] text-navy-500">No vehicle selected</span>
          ) : scope.multi ? (
            <span className="flex items-center gap-1 text-[10.5px] font-semibold text-navy-800">
              <Truck className="size-3.5 text-navy-500" />
              {scope.plates.length} vehicles
            </span>
          ) : (
            vehicle && (
              <span className="flex min-w-0 items-center gap-1.5">
                <Truck className={cn("size-3.5 shrink-0", STATUS_META[vehicle.status].text)} />
                <span className="truncate text-[11px] font-semibold text-navy-900">{vehicle.plate}</span>
                <span className="hidden truncate text-[10px] text-navy-500 lg:inline">
                  {vehicle.company} · {vehicle.type}
                </span>
                <span className={cn("flex shrink-0 items-center gap-1 text-[10px]", STATUS_META[vehicle.status].text)}>
                  <span className={cn("size-1.5 rounded-full", STATUS_META[vehicle.status].dot)} />
                  {STATUS_META[vehicle.status].label}
                </span>
              </span>
            )
          )}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleExpanded}
            disabled={collapsed}
            aria-label={expanded ? "Restore information panel height" : "Expand information panel to full height"}
            title={expanded ? "Restore panel height" : "Expand panel for detailed investigation"}
            className="flex size-5 items-center justify-center rounded-sm text-navy-500 hover:bg-navy-50 disabled:opacity-40 [&_svg]:size-3.5"
          >
            <Maximize2 />
          </button>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand information panel" : "Collapse information panel"}
            title={collapsed ? "Show the information panel" : "Collapse to the tab strip to give the cameras more room"}
            className="flex size-5 items-center justify-center rounded-sm border border-navy-200 text-navy-600 hover:bg-navy-50 [&_svg]:size-3"
          >
            {collapsed ? <ChevronUp /> : <ChevronDown />}
          </button>
        </div>
      </div>

      {/* ---- Body ---- */}
      {!collapsed && (
        <div className="flex min-h-0 flex-1 flex-col" role="tabpanel">
          {tab === "gps" && <GPSMonitor vehicles={vehicles} scope={scope} onExport={onExport} />}
          {tab === "media" && <MediaFiles vehicles={vehicles} scope={scope} />}
          {tab === "commands" && (
            <CommandTracking vehicles={vehicles} scope={scope} log={commands} onLog={onCommands} />
          )}
          {tab === "events" && <EventLogs vehicles={vehicles} scope={scope} />}
        </div>
      )}
    </div>
  );
}
