import { Grid2x2, Map as MapIcon, Monitor } from "lucide-react";
import { cn } from "@/utils/cn";
import type { ViewingMode } from "@/hooks/useVideoWall";

/*
 * VIEWING MODE SELECTOR
 *
 * Camera Only / Camera + Map / Map Only as a compact segmented control. Mode is
 * a property of the wall state, not of this component, so switching never
 * remounts the grid and panel assignments survive every change.
 */

export const VIEWING_MODES: { key: ViewingMode; label: string; short: string; icon: typeof Monitor }[] = [
  { key: "camera", label: "Camera Only", short: "Camera", icon: Monitor },
  { key: "both", label: "Camera + Map", short: "Camera + Map", icon: Grid2x2 },
  { key: "map", label: "Map Only", short: "Map", icon: MapIcon },
];

export function ViewingModeSelector({
  mode,
  onMode,
}: {
  mode: ViewingMode;
  onMode: (m: ViewingMode) => void;
}) {
  return (
    <div className="flex rounded-md border border-navy-200 p-0.5" role="group" aria-label="Viewing mode">
      {VIEWING_MODES.map((m) => {
        const Icon = m.icon;
        return (
          <button
            key={m.key}
            type="button"
            onClick={() => onMode(m.key)}
            aria-pressed={mode === m.key}
            aria-label={`${m.label} mode`}
            title={m.label}
            className={cn(
              "flex h-6 items-center gap-1 rounded-sm px-1.5 text-[10px] font-medium transition-colors [&_svg]:size-3",
              mode === m.key ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
            )}
          >
            <Icon />
            <span className="hidden lg:inline">{m.short}</span>
          </button>
        );
      })}
    </div>
  );
}
