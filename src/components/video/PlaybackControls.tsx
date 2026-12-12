import { useEffect, useRef, useState } from "react";
import { Maximize2, Pause, Play, SkipBack, SkipForward, Square, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/utils/cn";
import { fmtClock, PLAYBACK_SPEEDS, playbackClip, type PlaybackSpeed } from "@/data/videoDemo";
import type { CameraId } from "@/data/videoCameras";

/*
 * VIDEO PLAYBACK BAR
 *
 * The transport strip that sits directly under the camera/map area, matching the
 * reference: play, stop, previous/next, audio, a full-width progress slider with
 * current time and total duration, a speed selector and fullscreen.
 *
 * The timeline is a SAMPLE timeline — no recorded footage exists — so it is
 * badged as such. Everything still moves real state; it just never claims to be
 * playing back recorded media.
 */

interface Props {
  /** Active panel's camera, or null when nothing is assigned. */
  plate: string | null;
  channel: CameraId | null;
  onFullscreen: () => void;
  canFullscreen: boolean;
}

export function PlaybackControls({ plate, channel, onFullscreen, canFullscreen }: Props) {
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [playing, setPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [audioOn, setAudioOn] = useState(true);
  const raf = useRef<number | null>(null);
  const last = useRef<number>(0);

  const clip = plate && channel ? playbackClip(plate, channel) : null;
  const duration = clip?.durationSec ?? 0;
  const hasClip = !!clip;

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

  const step = (delta: number) =>
    setPositionSec((p) => Math.min(duration, Math.max(0, p + delta)));

  return (
    <div className="flex h-9 shrink-0 items-center gap-1.5 border-t border-navy-200 bg-white px-2.5">
      {/* Play */}
      <button
        type="button"
        disabled={!hasClip}
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause playback" : "Play playback"}
        title={hasClip ? (playing ? "Pause sample playback" : "Play sample playback") : "Assign a camera to enable playback"}
        className="flex size-7 items-center justify-center rounded-md bg-electric-500 text-white transition-colors hover:bg-electric-600 disabled:cursor-not-allowed disabled:bg-navy-200 [&_svg]:size-3.5"
      >
        {playing ? <Pause /> : <Play />}
      </button>

      {/* Stop */}
      <button
        type="button"
        disabled={!hasClip}
        onClick={() => {
          setPlaying(false);
          setPositionSec(0);
        }}
        aria-label="Stop playback"
        title="Stop and rewind to the start"
        className="flex size-6 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <Square />
      </button>

      {/* Previous / next */}
      <button
        type="button"
        disabled={!hasClip}
        onClick={() => step(-10)}
        aria-label="Previous 10 seconds"
        title="Jump back 10 seconds"
        className="flex size-6 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <SkipBack />
      </button>
      <button
        type="button"
        disabled={!hasClip}
        onClick={() => step(10)}
        aria-label="Next 10 seconds"
        title="Jump forward 10 seconds"
        className="flex size-6 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <SkipForward />
      </button>

      {/* Audio */}
      <button
        type="button"
        disabled={!hasClip}
        onClick={() => setAudioOn((a) => !a)}
        aria-label={audioOn ? "Mute playback audio" : "Unmute playback audio"}
        title={audioOn ? "Mute playback audio" : "Unmute playback audio"}
        className="flex size-6 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        {audioOn ? <Volume2 /> : <VolumeX />}
      </button>

      <span className="mx-0.5 h-4 w-px shrink-0 bg-navy-200" />

      {/* Progress */}
      <div className="relative flex min-w-0 flex-1 items-center">
        <div className="pointer-events-none absolute inset-x-0 h-[3px] rounded-full bg-navy-100" />
        <div
          className="pointer-events-none absolute left-0 h-[3px] rounded-full bg-electric-500"
          style={{ width: `${duration > 0 ? (positionSec / duration) * 100 : 0}%` }}
        />
        <input
          type="range"
          min={0}
          max={Math.max(1, duration)}
          step={1}
          value={Math.round(positionSec)}
          disabled={!hasClip}
          onChange={(e) => setPositionSec(Number(e.target.value))}
          aria-label="Playback timeline"
          title="Seek within the sample timeline"
          className="relative z-10 h-4 w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed"
        />
      </div>

      <span className="shrink-0 tabular-nums text-[10.5px] text-navy-700">
        {fmtClock(positionSec)} / {hasClip ? fmtClock(duration) : "00:00"}
      </span>

      <span
        title={hasClip ? "Sample timeline — no recorded footage is connected" : "Assign a camera to use the sample playback"}
        className={cn(
          "hidden shrink-0 rounded-sm border px-1.5 py-[1px] text-[9px] font-bold tracking-wide sm:inline",
          hasClip ? "border-orange-300 bg-orange-50 text-orange-700" : "border-navy-200 bg-navy-50 text-navy-500"
        )}
      >
        {hasClip ? "SAMPLE" : "NO CLIP"}
      </span>

      {/* Speed */}
      <select
        value={speed}
        disabled={!hasClip}
        onChange={(e) => setSpeed(Number(e.target.value) as PlaybackSpeed)}
        aria-label="Playback speed"
        title="Playback speed"
        className="h-6 shrink-0 rounded-sm border border-navy-200 bg-white px-1 text-[10.5px] font-semibold tabular-nums text-navy-700 outline-none hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300"
      >
        {PLAYBACK_SPEEDS.map((sp) => (
          <option key={sp} value={sp}>
            {sp}x
          </option>
        ))}
      </select>

      <button
        type="button"
        disabled={!canFullscreen}
        onClick={onFullscreen}
        aria-label="Playback fullscreen"
        title={canFullscreen ? "Open the active camera full screen" : "Assign a camera to enable fullscreen"}
        className="flex size-6 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300 [&_svg]:size-3.5"
      >
        <Maximize2 />
      </button>
    </div>
  );
}
