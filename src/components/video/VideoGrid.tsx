import { VideoPanel } from "./VideoPanel";
import { LAYOUT_GEOMETRY, type LayoutCount, type PanelState } from "@/hooks/useVideoWall";
import { videoProfile, type CameraId } from "@/data/videoCameras";
import type { Vehicle } from "@/types/fleet";
import type { StreamQuality } from "@/data/videoStream";

interface Props {
  panels: PanelState[];
  layout: LayoutCount;
  quality: StreamQuality;
  vehiclesByPlate: Map<string, Vehicle>;
  activePanel: number;
  onActivate: (index: number) => void;
  onTogglePlay: (index: number) => void;
  onToggleMute: (index: number) => void;
  onSnapshot: (index: number) => void;
}

/** Fill the Video Monitor's assigned camera workspace with equal grid tracks. */
export function VideoGrid({
  panels,
  layout,
  quality,
  vehiclesByPlate,
  activePanel,
  onActivate,
  onTogglePlay,
  onToggleMute,
  onSnapshot,
}: Props) {
  const { cols, rows } = LAYOUT_GEOMETRY[layout];
  const dense = layout >= 12;

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 overflow-hidden bg-page">
      <div
        className="grid h-full min-h-0 w-full min-w-0 flex-1 grid-flow-row gap-1.5"
        data-grid-columns={cols}
        data-grid-rows={rows}
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          alignContent: "stretch",
          alignItems: "stretch",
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
              onTogglePlay={() => onTogglePlay(panel.index)}
              onToggleMute={() => onToggleMute(panel.index)}
              onSnapshot={() => onSnapshot(panel.index)}
            />
          );
        })}
      </div>
    </div>
  );
}
