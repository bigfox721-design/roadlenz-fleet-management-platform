import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import { cn } from "@/utils/cn";
import { fmtClock, PLAYBACK_SPEEDS, playbackClip, type PlaybackSpeed } from "@/data/videoDemo";
import type { CameraId } from "@/data/videoCameras";

/*
 * VIDEO PLAYBACK BAR
 *
 * A fixed, compact transport below the grid. The timeline is a SAMPLE timeline:
 * no recorded footage exists, so the clip is labelled as a sample and the clock
 * advances over the sample duration. It is fully interactive — play, pause, stop,
 * seek and speed all drive real state — but it never claims to be playing back
 * recorded media.
 */

interface Props {
  /** Active panel's camera, or null when nothing is assigned. */
  plate: string | null;
  channel: CameraId | null;
}

export function PlaybackControls({ plate, channel }: Props) {
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [playing, setPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const raf = useRef<number | null>(null);
  const last = useRef<number>(0);

  const clip = plate && channel ? playbackClip(plate, channel) : null;
  const duration = clip?.durationSec ?? 0;

  /* Reset the transport whenever the operator switches camera. */
  useEffect(() => {
    setPlaying(false);
    setPositionSec(0);
  }, [plate, channel]);

  /* Real clock driving the sample position, at the chosen multiplier. */
  useEffect(() => {
    if (!playing || duration === 0) return;
    last.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - last.current) / 1000;
      last.current = now;
      setPositionSec((p) => {
        const next = p + dt * speed;
        if (next >= duration) {
          setPlaying(false);
          return duration;
        }
        return next;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
  }, [playing, speed, duration]);

  const hasClip = !!clip;
  const pct = duration > 0 ? (positionSec / duration) * 100 : 0;

  return (
    <div className="flex h-7 shrink-0 items-center gap-1.5 border-t border-navy-200 bg-white px-2">
      <span className="hidden text-[10px] font-semibold uppercase tracking-wide text-navy-500 md:inline">Playback</span>

      <button
        type="button"
        disabled={!hasClip}
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause playback" : "Play playback"}
        title={playing ? "Pause" : "Play"}
        className="flex size-6 items-center justify-center rounded-sm border border-navy-200 text-navy-700 hover:bg-navy-50 disabled:opacity-40 [&_svg]:size-3"
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <button
        type="button"
        disabled={!hasClip}
        onClick={() => {
          setPlaying(false);
          setPositionSec(0);
        }}
        aria-label="Stop playback"
        title="Stop"
        className="flex size-6 items-center justify-center rounded-sm border border-navy-200 text-navy-700 hover:bg-navy-50 disabled:opacity-40 [&_svg]:size-3"
      >
        <Square />
      </button>

      <span className="shrink-0 text-[10px] tabular-nums text-navy-700">{fmtClock(positionSec)}</span>

      {/* Seek */}
      <div className="relative flex min-w-0 flex-1 items-center">
        <div className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-navy-100" />
        <div className="pointer-events-none absolute left-0 h-1 rounded-full bg-electric-500" style={{ width: `${pct}%` }} />
        <input
          type="range"
          min={0}
          max={Math.max(1, duration)}
          step={1}
          value={Math.round(positionSec)}
          disabled={!hasClip}
          onChange={(e) => setPositionSec(Number(e.target.value))}
          aria-label="Playback timeline"
          className="relative z-10 h-4 w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed"
        />
      </div>

      <span className="shrink-0 text-[10px] tabular-nums text-navy-500">{hasClip ? fmtClock(duration) : "--:--"}</span>

      {/* Speed */}
      <select
        value={speed}
        disabled={!hasClip}
        onChange={(e) => setSpeed(Number(e.target.value) as PlaybackSpeed)}
        aria-label="Playback speed"
        title="Playback speed"
        className="h-6 shrink-0 rounded-sm border border-navy-200 bg-white pl-1 pr-0.5 text-[10px] font-semibold tabular-nums text-navy-700 outline-none hover:bg-navy-50 disabled:opacity-40"
      >
        {PLAYBACK_SPEEDS.map((s) => (
          <option key={s} value={s}>
            {s}x
          </option>
        ))}
      </select>

      <span
        className={cn(
          "hidden shrink-0 rounded-sm border px-1.5 py-px text-[9px] font-bold tracking-wide sm:inline",
          hasClip ? "border-orange-300 bg-orange-50 text-orange-700" : "border-navy-200 bg-navy-50 text-navy-500"
        )}
        title={hasClip ? "Sample timeline — no recorded footage is connected" : "Assign a camera to use the sample playback"}
      >
        {hasClip ? "SAMPLE" : "NO CLIP"}
      </span>

      {clip && <span className="hidden truncate text-[9.5px] text-navy-500 xl:inline">{clip.label}</span>}
    </div>
  );
}
