import { useCallback, useRef } from "react";
import { Maximize2, Pause, Play, SkipBack, SkipForward, Square, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/utils/cn";
import { SPEEDS, type PlaybackRate } from "@/hooks/useRecordingPlayback";
import { fmtClockOfDay, fmtDuration } from "@/data/playback";

/*
 * TRANSPORT BAR
 *
 * A slim 40px strip under the camera workspace. Play/pause drives the shared
 * clock, the scrubber seeks it, and the speed pills set the multiplier — all of
 * it is wired to `useRecordingPlayback`, so the wall, the timelines and the map
 * stay in step with whatever the operator does here.
 *
 * The scrubber is a pointer-driven track (click to jump, drag to scrub) with
 * arrow-key support, and it holds the clock still while the pointer is down so
 * the playhead cannot fight the drag.
 */

interface Props {
  playing: boolean;
  onToggle: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  canStep: boolean;
  rate: PlaybackRate;
  onRate: (r: PlaybackRate) => void;
  muted: boolean;
  onMute: () => void;
  progress: number;
  onScrub: (fraction: number) => void;
  onScrubStart: () => void;
  onScrubEnd: () => void;
  /** Formatted clock of the playhead. */
  position: string;
  /** Session length, formatted. */
  duration: string;
  /** Recorded instant of the playhead, e.g. "23/11/2026 09:12:44". */
  absolute: string;
  disabled: boolean;
  onFullscreen: () => void;
  fullscreen: boolean;
}

export function PlaybackTransport({
  playing,
  onToggle,
  onStop,
  onPrev,
  onNext,
  canStep,
  rate,
  onRate,
  muted,
  onMute,
  progress,
  onScrub,
  onScrubStart,
  onScrubEnd,
  position,
  duration,
  absolute,
  disabled,
  onFullscreen,
  fullscreen,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const fractionAt = useCallback((clientX: number) => {
    const box = trackRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return null;
    return Math.min(1, Math.max(0, (clientX - box.left) / box.width));
  }, []);

  const beginDrag = (clientX: number) => {
    const f = fractionAt(clientX);
    if (f === null) return;
    dragging.current = true;
    onScrubStart();
    onScrub(f);
    document.body.style.userSelect = "none";

    const move = (e: MouseEvent) => {
      if (!dragging.current) return;
      const next = fractionAt(e.clientX);
      if (next !== null) onScrub(next);
    };
    const up = () => {
      dragging.current = false;
      document.body.style.removeProperty("user-select");
      onScrubEnd();
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  const pct = Math.min(100, Math.max(0, progress * 100));

  return (
    <div
      className="flex h-10 shrink-0 items-center gap-1.5 border-b border-navy-200 bg-white px-2.5"
      role="group"
      aria-label="Playback transport"
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={playing ? "Pause playback" : "Play playback"}
        title={playing ? "Pause" : "Play"}
        className="flex size-7 shrink-0 items-center justify-center rounded-md bg-electric-500 text-white transition-colors hover:bg-electric-600 disabled:cursor-not-allowed disabled:bg-navy-200 [&_svg]:size-3.5"
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <button
        type="button"
        onClick={onStop}
        disabled={disabled}
        aria-label="Stop playback"
        title="Stop and return to the start of the recording"
        className="flex size-6 shrink-0 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <Square />
      </button>

      <span className="mx-0.5 h-4 w-px shrink-0 bg-navy-200" />

      <button
        type="button"
        onClick={onPrev}
        disabled={disabled || !canStep}
        aria-label="Previous recording segment"
        title="Jump to the previous recorded segment on the selected channel"
        className="flex size-6 shrink-0 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <SkipBack />
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={disabled || !canStep}
        aria-label="Next recording segment"
        title="Jump to the next recorded segment on the selected channel"
        className="flex size-6 shrink-0 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <SkipForward />
      </button>

      <span className="mx-0.5 h-4 w-px shrink-0 bg-navy-200" />

      {/* Speed */}
      <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Playback speed">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onRate(s as PlaybackRate)}
            aria-pressed={rate === s}
            title={`Play at ${s}× speed`}
            className={cn(
              "h-6 rounded-sm px-1.5 text-[10.5px] font-semibold tabular-nums transition-colors",
              rate === s ? "bg-electric-50 text-electric-700 ring-1 ring-electric-300" : "text-navy-600 hover:bg-navy-50"
            )}
          >
            {s}×
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onMute}
        aria-label={muted ? "Unmute playback audio" : "Mute playback audio"}
        aria-pressed={!muted}
        title={muted ? "Unmute audio" : "Mute audio"}
        className="ml-0.5 flex size-6 shrink-0 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 [&_svg]:size-3.5"
      >
        {muted ? <VolumeX /> : <Volume2 />}
      </button>

      {/* Scrubber */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Playback position"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-valuetext={`${position} of ${duration}`}
        aria-disabled={disabled}
        title={disabled ? "Run a search to enable the timeline" : `${position} of ${duration}`}
        onMouseDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          beginDrag(e.clientX);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
            e.preventDefault();
            const step = e.key === "Home" ? -1 : e.key === "End" ? 1 : (e.shiftKey ? 0.05 : 0.01) * (e.key === "ArrowRight" ? 1 : -1);
            onScrub(Math.min(1, Math.max(0, progress + step)));
          }
        }}
        className={cn(
          "group relative mx-1 h-6 min-w-[60px] flex-1",
          disabled ? "cursor-not-allowed" : "cursor-pointer"
        )}
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-navy-200">
          <div
            className={cn("h-full rounded-full", disabled ? "bg-navy-300" : "bg-electric-500")}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div
          className={cn(
            "absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm transition-transform group-hover:scale-125",
            disabled ? "bg-navy-300" : "bg-electric-500"
          )}
          style={{ left: `${pct}%` }}
        />
      </div>

      {/* Readouts */}
      <div className="flex shrink-0 items-center gap-1.5 text-[10.5px] tabular-nums">
        <span className="font-semibold text-navy-900" title={absolute}>
          {position}
        </span>
        <span className="text-navy-400">/</span>
        <span className="text-navy-600">{duration}</span>
      </div>

      <button
        type="button"
        onClick={onFullscreen}
        disabled={disabled}
        aria-label={fullscreen ? "Exit playback fullscreen" : "Playback fullscreen"}
        title={fullscreen ? "Exit fullscreen" : "Fullscreen the workspace"}
        className="ml-0.5 flex size-6 shrink-0 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <Maximize2 />
      </button>
    </div>
  );
}

/** Shared clock formatter so the transport and the timeline read identically. */
export function transportPosition(startMs: number, offsetMs: number): string {
  return fmtClockOfDay(startMs + offsetMs);
}

export function transportDuration(durationMs: number): string {
  return fmtDuration(durationMs);
}
