import { CalendarClock, ChevronDown, ChevronUp, MapPin, Terminal, ListChecks } from "lucide-react";
import { cn } from "@/utils/cn";
import { GPSMonitor } from "./GPSMonitor";
import { MediaFiles } from "./MediaFiles";
import { CommandTracking } from "./CommandTracking";
import { EventLogs } from "./EventLogs";
import type { Vehicle } from "@/types/fleet";
import type { VehicleScope } from "@/data/videoSelection";
import type { CommandRecord } from "@/data/videoDemo";

/*
 * BOTTOM INFORMATION PANEL
 *
 * Fixed-height region with three tabs. Each tab manages its own scrolling inside
 * the content area, so the panel can never push the status bar off screen. The
 * panel can be collapsed to a tab strip when the operator wants more video space,
 * which is the only way its height changes.
 */

export const INFO_TABS = [
  { key: "gps", label: "GPS Monitor", icon: MapPin },
  { key: "media", label: "Media Files", icon: CalendarClock },
  { key: "commands", label: "Command Tracking", icon: Terminal },
  { key: "events", label: "Event Logs", icon: ListChecks },
] as const;

export type InfoTab = (typeof INFO_TABS)[number]["key"];

interface Props {
  /** Vehicles in the shared selection scope (empty = nothing selected). */
  vehicles: Vehicle[];
  scope: VehicleScope;
  /** Session command log, owned by the page so it survives tab switches. */
  commands: CommandRecord[];
  onCommands: (next: CommandRecord[]) => void;
  tab: InfoTab;
  onTab: (t: InfoTab) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onExport: (csv: string, rowCount: number, plate: string | null) => void;
  /** Fixed body height in px when expanded. */
  height: number;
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
  onExport,
  height,
}: Props) {
  return (
    <div
      className="flex shrink-0 flex-col border-t border-navy-200 bg-white"
      style={{ height: collapsed ? 32 : height }}
    >
      {/* Tab strip */}
      <div className="flex shrink-0 items-center gap-1 border-b border-navy-200 bg-white px-2 pt-1">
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
                "flex items-center gap-1.5 rounded-t-md border-b-2 px-3 pb-1.5 pt-1 text-[12px] font-semibold transition-colors [&_svg]:size-4",
                tab === t.key
                  ? "border-electric-500 text-electric-600"
                  : "border-transparent text-navy-600 hover:text-navy-900"
              )}
            >
              <Icon />
              {t.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand information panel" : "Collapse information panel"}
          title={collapsed ? "Expand information panel" : "Collapse information panel"}
          className="ml-auto flex size-6 items-center justify-center rounded-sm text-navy-600 hover:bg-navy-50 [&_svg]:size-4"
        >
          {collapsed ? <ChevronUp /> : <ChevronDown />}
        </button>
      </div>

      {/* Body */}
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
