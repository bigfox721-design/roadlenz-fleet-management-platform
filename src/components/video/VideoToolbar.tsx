import {
  Eraser,
  Grid2x2,
  LayoutGrid,
  Maximize2,
  Mic,
  MicOff,
  RefreshCw,
  Settings,
  SquareStack,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { LAYOUTS, type LayoutCount } from "@/hooks/useVideoWall";
import { DEMO_MODE, QUALITY_META, type StreamQuality } from "@/data/videoStream";

/*
 * TOP TOOLBAR
 *
 * Every control here is wired to real state; none is decorative. The toolbar is a
 * single compact white bar, matching the module's enterprise density.
 */

interface Props {
  layout: LayoutCount;
  onLayout: (l: LayoutCount) => void;
  quality: StreamQuality;
  onQuality: (q: StreamQuality) => void;
  activeCount: number;
  totalSlots: number;
  onRefresh: () => void;
  audioOn: boolean;
  onAudio: () => void;
  micOn: boolean;
  onMic: () => void;
  realtime: boolean;
  onRealtime: () => void;
  onSnapshotAll: () => void;
  onClearAll: () => void;
  onSettings: () => void;
  onFullscreen: () => void;
  refreshing: boolean;
}

const LAYOUT_ICON: Record<LayoutCount, typeof Grid2x2> = {
  1: SquareStack,
  4: Grid2x2,
  6: LayoutGrid,
  9: LayoutGrid,
  16: Grid2x2,
};

export function VideoToolbar({
  layout,
  onLayout,
  quality,
  onQuality,
  activeCount,
  totalSlots,
  onRefresh,
  audioOn,
  onAudio,
  micOn,
  onMic,
  realtime,
  onRealtime,
  onSnapshotAll,
  onClearAll,
  onSettings,
  onFullscreen,
  refreshing,
}: Props) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-navy-200 bg-white px-2">
      {/* Layout selector */}
      <span className="mr-0.5 text-[10px] font-semibold uppercase tracking-wide text-navy-500">Layout</span>
      <div className="flex rounded-md border border-navy-200 p-0.5">
        {LAYOUTS.map((l) => {
          const Icon = LAYOUT_ICON[l];
          return (
            <button
              key={l}
              type="button"
              onClick={() => onLayout(l)}
              aria-pressed={layout === l}
              aria-label={`${l} panel layout`}
              title={`${l} panel${l > 1 ? "s" : ""}`}
              className={cn(
                "flex h-6 items-center gap-1 rounded-sm px-1.5 text-[10px] font-medium tabular-nums transition-colors [&_svg]:size-3",
                layout === l ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
              )}
            >
              <Icon />
              {l}
            </button>
          );
        })}
      </div>

      <Divider />

      {/* Stream quality */}
      <span className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">Stream</span>
      <div className="flex rounded-md border border-navy-200 p-0.5">
        {(["sub", "main"] as StreamQuality[]).map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onQuality(q)}
            aria-pressed={quality === q}
            title={`${QUALITY_META[q].label} — ${QUALITY_META[q].purpose}`}
            className={cn(
              "h-6 rounded-sm px-2 text-[10px] font-medium transition-colors",
              quality === q ? "bg-electric-500 text-white" : "text-navy-600 hover:bg-navy-50"
            )}
          >
            {QUALITY_META[q].label}
          </button>
        ))}
      </div>
      <span className="hidden text-[9.5px] text-navy-400 xl:inline">{QUALITY_META[quality].resolution}</span>

      <Divider />

      {/* Active count */}
      <span className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-navy-700">
        {activeCount}/{totalSlots} active
      </span>

      <Divider />

      <ToolButton label="Refresh streams" onClick={onRefresh}>
        <RefreshCw className={cn(refreshing && "animate-spin")} />
      </ToolButton>
      <ToolButton label={audioOn ? "Mute all audio" : "Unmute all audio"} onClick={onAudio} active={audioOn}>
        {audioOn ? <Volume2 /> : <VolumeX />}
      </ToolButton>
      <ToolButton label={micOn ? "Microphone off" : "Microphone on"} onClick={onMic} active={micOn} danger={micOn}>
        {micOn ? <Mic /> : <MicOff />}
      </ToolButton>
      <ToolButton label={realtime ? "Real-time mode on" : "Real-time mode off"} onClick={onRealtime} active={realtime}>
        <span className={cn("size-2 rounded-full", realtime ? "bg-green-500" : "bg-navy-300")} />
      </ToolButton>
      <ToolButton label="Snapshot all active panels" onClick={onSnapshotAll}>
        <SquareStack />
      </ToolButton>

      <div className="ml-auto flex items-center gap-1">
        {DEMO_MODE && (
          <span className="rounded-sm border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-orange-700">
            DEMO MODE · NO STREAM SOURCE
          </span>
        )}
        <ToolButton label="Clear all panels" onClick={onClearAll}>
          <Eraser />
        </ToolButton>
        <ToolButton label="Video settings" onClick={onSettings}>
          <Settings />
        </ToolButton>
        <ToolButton label="Fullscreen" onClick={onFullscreen}>
          <Maximize2 />
        </ToolButton>
      </div>
    </div>
  );
}

function Divider() {
  return <span className="mx-0.5 h-4 w-px shrink-0 bg-navy-200" />;
}

function ToolButton({
  children,
  label,
  onClick,
  active,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-sm border transition-colors [&_svg]:size-3.5",
        danger
          ? "border-red-300 bg-red-50 text-red-600 hover:bg-red-100"
          : active
            ? "border-electric-300 bg-electric-50 text-electric-700"
            : "border-navy-200 text-navy-600 hover:border-navy-300 hover:bg-navy-50"
      )}
    >
      {children}
    </button>
  );
}
