import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Signal,
  Video,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { QUALITY_META, type StreamQuality } from "@/data/videoStream";
import type { PanelState } from "@/hooks/useVideoWall";
import type { CameraChannel } from "@/data/videoCameras";

/*
 * ONE VIDEO PANEL
 *
 * Renders the four states the wall can be in for a slot: empty, loading,
 * no-signal and live(simulated). Every panel is the same size by grid geometry,
 * so the wall reads as a uniform monitoring surface.
 *
 * There is no <video> element because no media source exists: the panel shows an
 * explicit SIMULATED placeholder rather than an unrelated clip. When the gateway
 * starts returning a manifest URL, `StreamSurface` is the one place that gains a
 * real player.
 */

interface Props {
  panel: PanelState;
  /** 1-based number shown in the empty state ("Panel 1"). */
  slot: number;
  quality: StreamQuality;
  /** The channel descriptor for the assigned camera, for label + health. */
  channel: CameraChannel | null;
  isActive: boolean;
  /** Compact rendering for 9/16-up layouts. */
  dense: boolean;
  onActivate: () => void;
  onClear: () => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSnapshot: () => void;
  onFullscreen: () => void;
}

/** Placeholder "video" surface. Replaced by the real player once a URL exists. */
function StreamSurface({ panel, dense }: { panel: PanelState; dense: boolean }) {
  const session = panel.session;
  const simulated = session?.simulated ?? true;

  if (panel.status === "no-signal" || panel.status === "error") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-navy-950 px-3 text-center">
        <WifiOff className={cn("text-navy-500", dense ? "size-4" : "size-6")} />
        {!dense && <span className="text-[10px] font-semibold tracking-[0.14em] text-navy-400">NO SIGNAL</span>}
        {!dense && <p className="max-w-[220px] text-[9.5px] leading-3 text-navy-500">{panel.reason}</p>}
      </div>
    );
  }

  if (panel.status === "connecting" || panel.status === "buffering") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-navy-950">
        <span className={cn("animate-spin rounded-full border-2 border-navy-700 border-t-electric-400", dense ? "size-4" : "size-6")} />
        {!dense && (
          <span className="text-[10px] font-medium tracking-[0.12em] text-navy-400">
            {panel.status === "connecting" ? "REQUESTING SESSION" : "BUFFERING"}
          </span>
        )}
      </div>
    );
  }

  /* playing / paused */
  return (
    <div className="absolute inset-0 bg-navy-950">
      {/* Simulated raster: a subtle signal pattern, never fake footage. */}
      <div className="absolute inset-0 opacity-[0.13] rl-video-raster" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
        {panel.status === "paused" ? (
          <Pause className={cn("text-navy-400", dense ? "size-4" : "size-6")} />
        ) : (
          <Video className={cn("text-navy-500", dense ? "size-4" : "size-6")} />
        )}
        {!dense && (
          <>
            <span className="text-[10px] font-semibold tracking-[0.16em] text-navy-300">
              {panel.status === "paused" ? "PAUSED" : simulated ? "SIMULATED STREAM" : "LIVE"}
            </span>
            <span className="text-[9px] text-navy-500">
              {QUALITY_META[session?.quality ?? "sub"].resolution} · no media source connected
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function VideoPanel({
  panel,
  slot,
  quality,
  channel,
  isActive,
  dense,
  onActivate,
  onClear,
  onTogglePlay,
  onToggleMute,
  onSnapshot,
  onFullscreen,
}: Props) {
  const assigned = panel.assignment;
  const hasSignal = panel.status === "playing" || panel.status === "paused";

  return (
    <div
      onMouseDown={onActivate}
      onFocus={onActivate}
      tabIndex={0}
      role="group"
      aria-label={assigned ? `${assigned.plate} ${assigned.channel}` : `Panel ${slot} empty`}
      className={cn(
        "group relative flex min-h-0 flex-col overflow-hidden rounded-md border bg-navy-950",
        isActive ? "border-electric-500 ring-1 ring-electric-500/40" : "border-navy-800"
      )}
    >
      <div className="relative min-h-0 flex-1">
        {!assigned ? (
          /* ---------- Empty state ---------- */
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
            <Camera className={cn("text-navy-600", dense ? "size-4" : "size-7")} />
            {!dense && (
              <>
                <span className="text-[11px] font-semibold text-navy-400">Panel {slot}</span>
                <span className="text-[9.5px] text-navy-500">Choose a channel</span>
              </>
            )}
          </div>
        ) : (
          <StreamSurface panel={panel} dense={dense} />
        )}

        {/* Channel + quality chips */}
        {assigned && (
          <div className="absolute left-1.5 top-1.5 flex items-center gap-1">
            <span className="rounded-sm bg-navy-900/85 px-1.5 py-px text-[9px] font-bold text-white">{assigned.channel}</span>
            {!dense && (
              <span className="rounded-sm bg-navy-900/70 px-1 py-px text-[8px] font-semibold tracking-wide text-navy-200">
                {QUALITY_META[panel.session?.quality ?? quality].short}
              </span>
            )}
          </div>
        )}

        {/* Simulated marker */}
        {assigned && hasSignal && (
          <span className="absolute right-1.5 top-1.5 rounded-sm border border-orange-400/40 bg-navy-900/80 px-1 py-px text-[8px] font-bold tracking-wide text-orange-300">
            SIM
          </span>
        )}

        {/* Snapshot flash */}
        {panel.snapshotTaken && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/85 text-[10px] font-bold tracking-wider text-navy-900">
            SNAPSHOT SAVED
          </span>
        )}

        {/* Per-panel controls, shown on hover/focus */}
        {assigned && (
          <div className="absolute bottom-1 right-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            <PanelBtn label={panel.status === "playing" ? "Pause" : "Play"} onClick={onTogglePlay}>
              {panel.status === "playing" ? <Pause /> : <Play />}
            </PanelBtn>
            <PanelBtn label={panel.muted ? "Unmute" : "Mute"} onClick={onToggleMute}>
              {panel.muted ? <VolumeX /> : <Volume2 />}
            </PanelBtn>
            <PanelBtn label="Snapshot" onClick={onSnapshot}>
              <Camera />
            </PanelBtn>
            <PanelBtn label="Fullscreen" onClick={onFullscreen}>
              <Maximize2 />
            </PanelBtn>
            <PanelBtn label="Remove from panel" onClick={onClear} danger>
              <CameraOff />
            </PanelBtn>
          </div>
        )}
      </div>

      {/* ---------- Panel caption ---------- */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-1 border-t border-navy-800 bg-navy-900 px-1.5",
          dense ? "h-[15px]" : "h-[19px]"
        )}
      >
        {assigned ? (
          <>
            <span className={cn("truncate font-semibold tracking-wide text-white", dense ? "text-[8.5px]" : "text-[10px]")}>
              {assigned.plate}
            </span>
            {!dense && <span className="truncate text-[9px] text-navy-400">{channel?.label ?? assigned.channel}</span>}
            <span
              className={cn(
                "ml-auto flex shrink-0 items-center gap-0.5 text-[8.5px] font-medium",
                panel.status === "playing" ? "text-green-400" : panel.status === "paused" ? "text-navy-300" : "text-orange-400"
              )}
              title={panel.status}
            >
              <Signal className="size-2.5" />
              {panel.status === "playing" ? "LIVE" : panel.status === "paused" ? "PAUSED" : panel.status === "no-signal" ? "NO SIG" : "WAIT"}
            </span>
          </>
        ) : (
          <span className={cn("truncate text-navy-500", dense ? "text-[8.5px]" : "text-[9.5px]")}>
            Panel {slot} · empty
          </span>
        )}
      </div>
    </div>
  );
}

function PanelBtn({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "flex size-5 items-center justify-center rounded-sm border bg-navy-900/90 text-navy-200 transition-colors [&_svg]:size-3",
        danger ? "border-red-500/40 hover:bg-red-600 hover:text-white" : "border-navy-700 hover:bg-navy-700 hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

/* ---------- Expanded (fullscreen) player ---------- */

export function VideoPlayerFullscreen({
  panel,
  channel,
  quality,
  onClose,
  onTogglePlay,
  onToggleMute,
  onSnapshot,
}: {
  panel: PanelState;
  channel: CameraChannel | null;
  quality: StreamQuality;
  onClose: () => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSnapshot: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [nativeFs, setNativeFs] = useState(false);

  /* Real browser fullscreen on open; Esc closes it. */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    void el.requestFullscreen?.().then(() => setNativeFs(true)).catch(() => setNativeFs(false));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    };
  }, [onClose]);

  const q = QUALITY_META[panel.session?.quality ?? quality];

  return (
    <div ref={ref} className="fixed inset-0 z-[1400] flex flex-col bg-navy-950">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-navy-800 px-3">
        <Video className="size-4 text-electric-400" />
        <span className="text-xs font-semibold tracking-wide text-white">{panel.assignment?.plate}</span>
        <span className="rounded-sm bg-navy-800 px-1.5 py-px text-[10px] font-bold text-navy-200">{panel.assignment?.channel}</span>
        <span className="truncate text-[11px] text-navy-400">{channel?.label}</span>
        <span className="rounded-sm border border-orange-400/40 px-1.5 py-px text-[9px] font-bold text-orange-300">SIMULATED</span>
        <span className="ml-auto text-[10px] tabular-nums text-navy-400">
          {q.label} · {q.resolution} · {q.bitrate}
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          className="flex size-6 items-center justify-center rounded-sm border border-navy-700 text-navy-200 hover:bg-navy-800 [&_svg]:size-3.5"
          aria-label={panel.muted ? "Unmute" : "Mute"}
        >
          {panel.muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button
          type="button"
          onClick={onSnapshot}
          className="flex size-6 items-center justify-center rounded-sm border border-navy-700 text-navy-200 hover:bg-navy-800 [&_svg]:size-3.5"
          aria-label="Snapshot"
        >
          <Camera />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex size-6 items-center justify-center rounded-sm border border-navy-700 text-navy-200 hover:bg-navy-800 [&_svg]:size-3.5"
          aria-label="Exit fullscreen"
        >
          {nativeFs ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <StreamSurface panel={panel} dense={false} />
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-md border border-navy-700 bg-navy-900/90 px-1.5 py-1">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={panel.status === "playing" ? "Pause" : "Play"}
            className="flex size-6 items-center justify-center rounded-sm text-white hover:bg-navy-700 [&_svg]:size-3.5"
          >
            {panel.status === "playing" ? <Pause /> : <Play />}
          </button>
          <span className="px-1 text-[10px] tabular-nums text-navy-300">
            {panel.status === "playing" ? "Live · simulated" : panel.status === "paused" ? "Paused" : panel.status}
          </span>
        </div>
      </div>
    </div>
  );
}
