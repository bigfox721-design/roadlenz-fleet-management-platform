import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchRecordingIndex,
  type PlaybackQuery,
  type RecordingIndex,
  type RecordingSegment,
} from "@/data/playback";
import type { CameraId } from "@/data/videoCameras";

/*
 * RECORDING PLAYBACK ENGINE
 *
 * Owns the one piece of state that has to stay consistent everywhere: where the
 * playhead is. The camera wall, the transport bar, the channel timelines and the
 * map all read the same `cursorMs`, so scrubbing one place moves all of them.
 *
 * The playhead is driven by requestAnimationFrame rather than a media element
 * because no recording URL exists in this deployment (see data/playback.ts). The
 * clock is scaled by the speed multiplier and clamped to the session, so the
 * transport behaves exactly as it will once a real stream is attached — the only
 * thing that changes later is who reports the current time.
 */

export type SearchStatus = "idle" | "loading" | "ready" | "error";

export const SPEEDS = [0.5, 1, 2, 4, 8, 16] as const;
export type PlaybackRate = (typeof SPEEDS)[number];

export interface RecordingPlayback {
  index: RecordingIndex | null;
  status: SearchStatus;
  error: string | null;
  /** Last query actually executed (null before the first search). */
  loadedQuery: PlaybackQuery | null;
  cursorMs: number;
  playing: boolean;
  rate: PlaybackRate;
  activeChannel: CameraId | null;
  /** True while the finger is on the scrubber; the clock is held still. */
  scrubbing: boolean;

  search: (query: PlaybackQuery) => Promise<void>;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  stop: () => void;
  seek: (ms: number) => void;
  seekFraction: (fraction: number) => void;
  setRate: (r: PlaybackRate) => void;
  setActiveChannel: (c: CameraId | null) => void;
  setScrubbing: (v: boolean) => void;
  /** Previous / next continuous recorded run on the active channel. */
  stepSegment: (dir: -1 | 1) => void;
  /** Everything the active channel has, in order. */
  activeSegments: RecordingSegment[];
  /** Segment under the playhead on the active channel, or null in a gap. */
  segmentAtCursor: RecordingSegment | null;
  /** Progress through the session, 0–1. */
  progress: number;
  /** Timeline position of the cursor within the session, in ms. */
  offsetMs: number;
}

export function useRecordingPlayback(initialChannel: CameraId | null = null): RecordingPlayback {
  const [index, setIndex] = useState<RecordingIndex | null>(null);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [loadedQuery, setLoadedQuery] = useState<PlaybackQuery | null>(null);

  const [cursorMs, setCursorMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<PlaybackRate>(1);
  const [activeChannel, setActiveChannel] = useState<CameraId | null>(initialChannel);
  const [scrubbing, setScrubbing] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  /* ---------------- search ---------------- */

  const search = useCallback(async (query: PlaybackQuery) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setError(null);
    setPlaying(false);

    try {
      const next = await fetchRecordingIndex(query, { signal: controller.signal });
      if (controller.signal.aborted) return;

      setIndex(next);
      setLoadedQuery(query);
      setStatus("ready");

      /* Park the playhead on the first channel that actually has material, so a
         search lands on a playable position rather than a blank gap. */
      const firstCh = next.channels.find((c) => !c.unavailable)?.id ?? next.channels[0]?.id ?? null;
      setActiveChannel((cur) => (cur && next.channels.some((c) => c.id === cur) ? cur : firstCh));

      const firstRun = next.segments.find((s) => s.kind !== "gap");
      setCursorMs(firstRun ? firstRun.startMs : next.session.startMs);
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      setStatus("error");
      setError((e as Error)?.message ?? "Recording index could not be loaded.");
      setIndex(null);
    }
  }, []);

  /* Abort in-flight work on unmount. */
  useEffect(() => () => abortRef.current?.abort(), []);

  /* ---------------- clock ---------------- */

  const durationMs = index?.durationMs ?? 0;
  const startMs = index?.session.startMs ?? 0;
  const endMs = index?.session.endMs ?? 0;

  useEffect(() => {
    if (!playing || !index || scrubbing) return;
    let raf = 0;
    let last = performance.now();

    /*
     * Elapsed time is measured here rather than taken from the rAF argument:
     * the timestamp is undefined in environments that stub the callback (test
     * harnesses, some polyfills), which would poison the clock with NaN on the
     * very first frame and never recover.
     */
    const tick = () => {
      const now = performance.now();
      const dt = Math.max(0, now - last);
      last = now;
      setCursorMs((cur) => {
        const next = cur + dt * rate;
        if (next >= endMs) {
          setPlaying(false);
          return endMs;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, index, rate, scrubbing, endMs]);

  /* ---------------- transport ---------------- */

  const play = useCallback(() => {
    if (!index || index.empty) return;
    /* Hitting play at the end restarts from the beginning rather than no-op. */
    setCursorMs((cur) => (cur >= endMs - 1 ? startMs : cur));
    setPlaying(true);
  }, [index, startMs, endMs]);

  const pause = useCallback(() => setPlaying(false), []);

  const toggle = useCallback(() => {
    if (playing) pause();
    else play();
  }, [playing, pause, play]);

  const stop = useCallback(() => {
    setPlaying(false);
    setCursorMs(startMs);
  }, [startMs]);

  const seek = useCallback(
    (ms: number) => {
      setCursorMs(Math.min(endMs, Math.max(startMs, ms)));
    },
    [startMs, endMs]
  );

  const seekFraction = useCallback(
    (fraction: number) => {
      if (!durationMs) return;
      const f = Math.min(1, Math.max(0, fraction));
      seek(startMs + f * durationMs);
    },
    [durationMs, startMs, seek]
  );

  /* ---------------- segments ---------------- */

  const activeSegments = useMemo(() => {
    if (!index || !activeChannel) return [];
    return index.segments
      .filter((s) => s.channel === activeChannel && s.kind !== "gap")
      .sort((a, b) => a.startMs - b.startMs);
  }, [index, activeChannel]);

  const segmentAtCursor = useMemo(() => {
    if (!activeChannel) return null;
    return (
      index?.segments.find(
        (s) => s.channel === activeChannel && cursorMs >= s.startMs && cursorMs < s.endMs
      ) ?? null
    );
  }, [index, activeChannel, cursorMs]);

  const stepSegment = useCallback(
    (dir: -1 | 1) => {
      if (!activeSegments.length) return;
      const current = activeSegments.findIndex((s) => cursorMs >= s.startMs && cursorMs < s.endMs);
      /* No segment under the cursor: land on the nearest run in that direction. */
      if (current === -1) {
        const target =
          dir === 1
            ? activeSegments.find((s) => s.startMs > cursorMs) ?? activeSegments[0]
            : [...activeSegments].reverse().find((s) => s.endMs <= cursorMs) ?? activeSegments[activeSegments.length - 1];
        setCursorMs(target.startMs);
        return;
      }
      const next = current + dir;
      const target = activeSegments[Math.min(activeSegments.length - 1, Math.max(0, next))];
      setCursorMs(target.startMs);
    },
    [activeSegments, cursorMs]
  );

  const offsetMs = Math.max(0, cursorMs - startMs);
  const progress = durationMs > 0 ? Math.min(1, Math.max(0, offsetMs / durationMs)) : 0;

  return {
    index,
    status,
    error,
    loadedQuery,
    cursorMs,
    playing,
    rate,
    activeChannel,
    scrubbing,
    search,
    play,
    pause,
    toggle,
    stop,
    seek,
    seekFraction,
    setRate,
    setActiveChannel,
    setScrubbing,
    stepSegment,
    activeSegments,
    segmentAtCursor,
    progress,
    offsetMs,
  };
}
