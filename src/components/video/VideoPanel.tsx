import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Maximize2, Minimize2, Pause, Play, Video, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/utils/cn";
import { QUALITY_META, type StreamQuality } from "@/data/videoStream";
import { VideoPlayer } from "./VideoPlayer";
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
      data-panel-index={panel.index}
      data-assigned={assigned ? `${assigned.plate}:${assigned.channel}` : ""}
      aria-label={assigned ? `Panel ${slot}: ${assigned.plate} ${assigned.channel}` : `Panel ${slot} empty`}
      className={cn(
        "group relative flex min-h-0 flex-col overflow-hidden rounded-md border bg-[#0b1a2e]",
        isActive ? "border-electric-400 ring-1 ring-electric-400/50" : "border-[#2a4a72]"
      )}
    >
      {/* ---------- Header bar: plate · channel · state · fullscreen ---------- */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-1.5 border-b border-white/10 bg-[#122744] px-2",
          dense ? "h-[17px]" : "h-[24px]"
        )}
      >
        {assigned ? (
          <>
            <span className={cn("truncate font-semibold text-white", dense ? "text-[8.5px]" : "text-[11px]")}>
              {assigned.plate}
            </span>
            {!dense && <span className="text-[10px] text-navy-300">•</span>}
            <span className={cn("truncate", dense ? "text-[8.5px] text-navy-300" : "text-[11px] text-navy-200")}>
              {assigned.channel}
              {!dense && channel ? ` – ${channel.label}` : ""}
            </span>
            <span
              className={cn(
                "ml-auto flex shrink-0 items-center gap-1 text-[9.5px] font-medium",
                panel.status === "playing"
                  ? "text-green-400"
                  : panel.status === "paused"
                    ? "text-navy-300"
                    : panel.status === "connecting" || panel.status === "buffering"
                      ? "text-navy-300"
                      : "text-orange-400"
              )}
              title={panel.status === "no-signal" ? panel.reason ?? "No signal" : panel.status}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  panel.status === "playing"
                    ? "bg-green-400"
                    : panel.status === "paused"
                      ? "bg-navy-400"
                      : panel.status === "connecting" || panel.status === "buffering"
                        ? "bg-navy-400"
                        : "bg-orange-400"
                )}
              />
              {panel.status === "playing"
                ? "Live"
                : panel.status === "paused"
                  ? "Paused"
                  : panel.status === "connecting" || panel.status === "buffering"
                    ? "Connecting..."
                    : panel.status === "no-signal"
                      ? "Offline"
                      : "Waiting"}
            </span>
            <button
              type="button"
              aria-label={`Open ${assigned.plate} ${assigned.channel} fullscreen`}
              title="Fullscreen"
              onClick={(e) => {
                e.stopPropagation();
                onFullscreen();
              }}
              className="flex size-4 shrink-0 items-center justify-center text-navy-300 hover:text-white [&_svg]:size-3"
            >
              <Maximize2 />
            </button>
          </>
        ) : (
          <span className={cn("truncate text-navy-400", dense ? "text-[8.5px]" : "text-[10.5px]")}>
            Panel {slot} · empty
          </span>
        )}
      </div>

      {/* ---------- Video surface ---------- */}
      <div className="relative min-h-0 flex-1">
        {!assigned ? (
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
          <VideoPlayer panel={panel} dense={dense} />
        )}

        {/* FHD chip, bottom-left, exactly as in the reference */}
        {assigned && hasSignal && !dense && (
          <span className="absolute bottom-1.5 left-1.5 rounded-sm bg-black/55 px-1.5 py-[1px] text-[9px] font-bold tracking-wide text-white">
            {QUALITY_META[panel.session?.quality ?? quality].short === "SUB" ? "SD" : "FHD"}
          </span>
        )}

        {/* Audio indicator shown on the panel like the reference */}
        {assigned && !panel.muted && !dense && (
          <span className="absolute bottom-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-black/55 text-white">
            <Volume2 className="size-3" />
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
          <div className="absolute right-1 top-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            <PanelBtn label={panel.status === "playing" ? "Pause" : "Play"} onClick={onTogglePlay}>
              {panel.status === "playing" ? <Pause /> : <Play />}
            </PanelBtn>
            <PanelBtn label={panel.muted ? "Unmute" : "Mute"} onClick={onToggleMute}>
              {panel.muted ? <VolumeX /> : <Volume2 />}
            </PanelBtn>
            <PanelBtn label="Snapshot" onClick={onSnapshot}>
              <Camera />
            </PanelBtn>
            <PanelBtn label="Remove from panel" onClick={onClear} danger>
              <CameraOff />
            </PanelBtn>
          </div>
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
        <VideoPlayer panel={panel} dense={false} />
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
