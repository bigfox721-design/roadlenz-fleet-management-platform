import { useEffect, useRef, useState } from "react";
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const { cols, rows } = LAYOUT_GEOMETRY[layout];
  const dense = layout >= 12;
  const gap = 8;
  const fillsWorkspace = layout === 6;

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
    <div ref={containerRef} className={`flex min-h-0 flex-1 overflow-auto bg-page p-1.5 ${fillsWorkspace ? "items-stretch justify-stretch" : "items-center justify-center"}`}>
      <div
        className={`grid min-h-0 min-w-0 gap-2 ${fillsWorkspace ? "h-full w-full" : "shrink-0"}`}
        data-grid-columns={cols}
        data-grid-rows={rows}
        data-panel-width={fillsWorkspace ? undefined : panelWidth}
        data-panel-height={fillsWorkspace ? undefined : panelHeight}
        style={fillsWorkspace ? {
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        } : {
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
