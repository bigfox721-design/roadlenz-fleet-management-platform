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
    <div className="flex items-center gap-1" role="group" aria-label="Viewing mode">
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
              "flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11.5px] font-medium transition-colors [&_svg]:size-4",
              mode === m.key
                ? "border-electric-500 bg-electric-500 text-white shadow-sm"
                : "border-navy-200 bg-white text-navy-700 hover:border-navy-300 hover:bg-navy-50"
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
