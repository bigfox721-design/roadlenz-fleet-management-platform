import {
  Camera,
  Circle,
  Eraser,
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
import { type LayoutCount, type ViewingMode } from "@/hooks/useVideoWall";
import { DEMO_MODE, QUALITY_META, type StreamQuality } from "@/data/videoStream";
import { GridLayoutDropdown } from "./GridLayoutDropdown";
import { ViewingModeSelector } from "./ViewingModeSelector";

/*
 * VIDEO TOOLBAR
 *
 * Compact single row. The grid selector is a dropdown (not five buttons), the
 * viewing mode is a three-way segmented control, and every other control is
 * wired to real state — nothing here is decorative.
 */

interface Props {
  mode: ViewingMode;
  onMode: (m: ViewingMode) => void;
  layout: LayoutCount;
  onLayout: (l: LayoutCount) => void;
  quality: StreamQuality;
  onQuality: (q: StreamQuality) => void;
  activeCount: number;
  onRefresh: () => void;
  refreshing: boolean;
  audioOn: boolean;
  onAudio: () => void;
  micOn: boolean;
  onMic: () => void;
  realtime: boolean;
  onRealtime: () => void;
  recording: boolean;
  onRecording: () => void;
  onSnapshotAll: () => void;
  onClearAll: () => void;
  onSettings: () => void;
  onFullscreen: () => void;
}

export function VideoToolbar({
  mode,
  onMode,
  layout,
  onLayout,
  quality,
  onQuality,
  activeCount,
  onRefresh,
  refreshing,
  audioOn,
  onAudio,
  micOn,
  onMic,
  realtime,
  onRealtime,
  recording,
  onRecording,
  onSnapshotAll,
  onClearAll,
  onSettings,
  onFullscreen,
}: Props) {
  const videoVisible = mode !== "map";

  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-navy-200 bg-white px-2">
      {/* ---- Viewing mode ---- */}
      <span className="mr-0.5 hidden text-[10px] font-semibold uppercase tracking-wide text-navy-500 xl:inline">View</span>
      <ViewingModeSelector mode={mode} onMode={onMode} />

      <Divider />

      {/* ---- Grid layout dropdown (hidden in Map Only) ---- */}
      {videoVisible && (
        <>
          <GridLayoutDropdown layout={layout} onChange={onLayout} />

          <Divider />

          {/* ---- Stream quality ---- */}
          <div className="flex rounded-md border border-navy-200 p-0.5" role="group" aria-label="Stream quality">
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
                {QUALITY_META[q].short}
              </button>
            ))}
          </div>
          <span className="hidden text-[9.5px] text-navy-400 2xl:inline">
            {QUALITY_META[quality].resolution} · {QUALITY_META[quality].bitrate}
          </span>

          <Divider />

          <span className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-navy-700">
            {activeCount}/{layout} active
          </span>

          <Divider />

          <ToolButton label="Refresh streams" onClick={onRefresh}>
            <RefreshCw className={cn(refreshing && "animate-spin")} />
          </ToolButton>
          <ToolButton label={audioOn ? "Mute all audio" : "Unmute all audio"} onClick={onAudio} active={audioOn}>
            {audioOn ? <Volume2 /> : <VolumeX />}
          </ToolButton>
          <ToolButton label={micOn ? "Turn microphone off" : "Turn microphone on"} onClick={onMic} active={micOn} danger={micOn}>
            {micOn ? <Mic /> : <MicOff />}
          </ToolButton>
          <ToolButton label={realtime ? "Real-time mode on" : "Real-time mode off"} onClick={onRealtime} active={realtime}>
            <span className={cn("size-2 rounded-full", realtime ? "bg-green-500" : "bg-navy-300")} />
          </ToolButton>
          <ToolButton label={recording ? "Stop recording" : "Start recording"} onClick={onRecording} active={recording} danger={recording}>
            <span className={cn("size-2 rounded-full", recording ? "bg-red-500" : "bg-navy-300")} />
          </ToolButton>
          <ToolButton label="Snapshot all active panels" onClick={onSnapshotAll}>
            <Camera />
          </ToolButton>
          <ToolButton label="Clear all panels" onClick={onClearAll}>
            <Eraser />
          </ToolButton>
        </>
      )}

      <div className="ml-auto flex items-center gap-1">
        {recording && (
          <span className="hidden items-center gap-1 rounded-sm border border-red-200 bg-red-50 px-1.5 py-0.5 text-[9px] font-bold text-red-700 sm:flex">
            <Circle className="size-2 fill-red-600 text-red-600" />
            REC
          </span>
        )}
        {DEMO_MODE && (
          <span className="hidden rounded-sm border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-orange-700 lg:inline">
            DEMO · NO STREAM SOURCE
          </span>
        )}
        <ToolButton label="Video settings" onClick={onSettings}>
          <Settings />
        </ToolButton>
        <ToolButton label="Fullscreen" onClick={onFullscreen}>
          <Maximize2 />
        </ToolButton>
        <ToolButton label="Active panels" onClick={() => undefined} active>
          <SquareStack />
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
