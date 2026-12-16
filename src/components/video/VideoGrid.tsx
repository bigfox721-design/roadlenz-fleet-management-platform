import { useEffect, useRef, useState } from "react";
import { VideoPanel } from "./VideoPanel";
import { LAYOUT_GEOMETRY, type LayoutCount, type PanelState } from "@/hooks/useVideoWall";
import { videoProfile, type CameraId } from "@/data/videoCameras";
import type { Vehicle } from "@/types/fleet";
import type { StreamQuality } from "@/data/videoStream";

/*
 * The panel wall measures its available area and sizes equal landscape cells
 * against both width and height. This keeps panels at 16:9 when possible while
 * retaining their requested row/column counts, including 8×8. The scroll region
 * is a safety valve for unusually constrained viewports.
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const { cols, rows } = LAYOUT_GEOMETRY[layout];
  const dense = layout >= 12;
  const gap = 8;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setArea({ width: Math.max(0, rect.width - 12), height: Math.max(0, rect.height - 12) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const widthLimit = Math.max(0, (area.width - gap * (cols - 1)) / cols);
  const heightLimit = Math.max(0, ((area.height - gap * (rows - 1)) / rows) * (16 / 9));
  const panelWidth = Math.max(1, Math.floor(Math.min(widthLimit || 240, heightLimit || 135)));
  const panelHeight = Math.floor(panelWidth * 9 / 16);

  return (
    <div ref={containerRef} className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-page p-1.5">
      <div
        className="grid shrink-0 gap-2"
        data-grid-columns={cols}
        data-grid-rows={rows}
        data-panel-width={panelWidth}
        data-panel-height={panelHeight}
        style={{
          gridTemplateColumns: `repeat(${cols}, ${panelWidth}px)`,
          gridTemplateRows: `repeat(${rows}, ${panelHeight}px)`,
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
