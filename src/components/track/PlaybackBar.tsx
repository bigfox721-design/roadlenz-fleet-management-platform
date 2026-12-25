import { Pause, Play, Square } from "lucide-react";
import { fmtDateTime, fmtTime } from "@/lib/format";
import type { TrackHistory } from "@/data/trackHistory";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/button";

const SPEEDS = [1, 2, 4, 8, 16] as const;
export type PlaybackSpeed = (typeof SPEEDS)[number];

interface PlaybackBarProps {
  history: TrackHistory;
  index: number;
  playing: boolean;
  speed: PlaybackSpeed;
  onTogglePlay: () => void;
  onStop: () => void;
  onSpeed: (s: PlaybackSpeed) => void;
  onSeek: (index: number) => void;
}

/**
 * Playback toolbar below the route map. The slider is indexed by GPS record, so
 * the position always corresponds to a real recorded fix and stays in sync with
 * the S/E markers and the metric totals.
 */
export function PlaybackBar({ history, index, playing, speed, onTogglePlay, onStop, onSpeed, onSeek }: PlaybackBarProps) {
  const total = history.records.length;
  const current = history.records[Math.min(index, total - 1)];

  /* Timeline tick marks: stops (blue) and GPS gaps (orange). */
  const marks = [
    ...history.stops.map((s) => ({ pct: (history.records.findIndex((r) => r.t >= s.arriveMs) / Math.max(1, total - 1)) * 100, tone: "bg-electric-500" })),
    ...history.records.map((r, i) => (r.gap ? { pct: (i / Math.max(1, total - 1)) * 100, tone: "bg-st-parked" } : null)).filter(Boolean),
  ] as { pct: number; tone: string }[];

  return (
    <div className="shrink-0 border-t border-navy-200 bg-white">
      <div className="flex items-center gap-2 px-2 py-0.5">
        <div className="flex items-center gap-1">
          <Button
            variant={playing ? "secondary" : "default"}
            size="icon"
            onClick={onTogglePlay}
            aria-label={playing ? "Pause playback" : "Play route"}
            title={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause /> : <Play />}
          </Button>
          <Button variant="outline" size="icon" onClick={onStop} aria-label="Stop playback" title="Stop">
            <Square />
          </Button>
        </div>

        <div className="flex items-center gap-0.5 rounded-md border border-navy-200 p-0.5">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSpeed(s)}
              aria-pressed={speed === s}
              className={cn(
                "h-6 rounded-sm px-2 text-xs font-medium",
                speed === s ? "bg-electric-500 text-white" : "text-navy-600 hover:bg-navy-50"
              )}
            >
              {s}x
            </button>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute left-0 right-0 top-1/2 flex h-1 -translate-y-1/2 items-center">
            {marks.map((m, i) => (
              <span key={i} className={cn("absolute size-1.5 rounded-full", m.tone)} style={{ left: `${Math.min(100, Math.max(0, m.pct))}%` }} />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, total - 1)}
            value={Math.min(index, total - 1)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Playback timeline"
            className="rl-range relative w-full bg-transparent"
          />
        </div>

        <span className="shrink-0 text-xs tabular-nums text-navy-600">
          {current ? fmtTime(new Date(current.t).toISOString()) : "--:--"}
        </span>
        <span className="hidden shrink-0 text-[11px] tabular-nums text-navy-400 xl:inline">
          {fmtDateTime(new Date(history.startMs).toISOString())} → {fmtDateTime(new Date(history.endMs).toISOString())}
        </span>
      </div>
    </div>
  );
}
