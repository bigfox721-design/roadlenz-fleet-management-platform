import { VideoPanel } from "./VideoPanel";
import { LAYOUT_GEOMETRY, type LayoutCount, type PanelState } from "@/hooks/useVideoWall";
import { videoProfile, type CameraId } from "@/data/videoCameras";
import type { Vehicle } from "@/types/fleet";
import type { StreamQuality } from "@/data/videoStream";

/*
 * THE GRID
 *
 * Lays out N panels using explicit CSS grid geometry, so every panel in a given
 * layout is exactly the same size. Row heights use minmax(0,1fr) so panels can
 * never overflow their container — the grid always fits the available height, and
 * the page never scrolls.
 */

interface Props {
  panels: PanelState[];
  layout: LayoutCount;
  quality: StreamQuality;
  vehiclesByPlate: Map<string, Vehicle>;
  activePanel: number;
  onActivate: (index: number) => void;
  onClear: (index: number) => void;
  onTogglePlay: (index: number) => void;
  onToggleMute: (index: number) => void;
  onSnapshot: (index: number) => void;
  onFullscreen: (index: number) => void;
}

export function VideoGrid({
  panels,
  layout,
  quality,
  vehiclesByPlate,
  activePanel,
  onActivate,
  onClear,
  onTogglePlay,
  onToggleMute,
  onSnapshot,
  onFullscreen,
}: Props) {
  const { cols, rows } = LAYOUT_GEOMETRY[layout];
  const dense = layout >= 12;

  return (
    <div className="min-h-0 flex-1 overflow-hidden bg-page p-1.5">
      <div
        className="grid h-full w-full gap-1.5 sm:gap-2"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {panels.map((panel) => {
          const vehicle = panel.assignment ? vehiclesByPlate.get(panel.assignment.plate) ?? null : null;
          const profile = vehicle ? videoProfile(vehicle) : null;
          const channel = profile?.channels.find((c) => c.id === (panel.assignment?.channel as CameraId)) ?? null;
          return (
            <VideoPanel
              key={panel.index}
              panel={panel}
              slot={panel.index + 1}
              quality={quality}
              channel={channel}
              isActive={activePanel === panel.index}
              dense={dense}
              onActivate={() => onActivate(panel.index)}
              onClear={() => onClear(panel.index)}
              onTogglePlay={() => onTogglePlay(panel.index)}
              onToggleMute={() => onToggleMute(panel.index)}
              onSnapshot={() => onSnapshot(panel.index)}
              onFullscreen={() => onFullscreen(panel.index)}
            />
          );
        })}
      </div>
    </div>
  );
}
