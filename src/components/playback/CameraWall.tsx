import { useCallback, useEffect, useRef, useState } from "react";
import { SplitHandle } from "@/components/video/SplitHandle";
import { RecordingCameraPanel, panelStateFor, type PanelState } from "./RecordingCameraPanel";
import type { RecordingChannel, RecordingIndex } from "@/data/playback";
import type { CameraId } from "@/data/videoCameras";
import type { LayoutCount } from "@/hooks/useVideoWall";
import { LAYOUT_GEOMETRY } from "@/hooks/useVideoWall";
import { cn } from "@/utils/cn";

/*
 * CAMERA WALL + PANEL SPLITTERS
 *
 * Two independent resizing behaviours, both real:
 *
 *   1. Grid tracks. The wall keeps its grid slots in state rather than reading
 *      them from a fixed template, so the dividers between columns and rows can
 *      rewrite them. Each divider redistributes pixels between exactly two
 *      neighbouring tracks — dragging between CH1 and CH2 widens CH1 and narrows
 *      CH2, it never reflows the whole grid.
 *
 *   2. Panel count. The layout dropdown changes how many slots exist; the custom
 *      track sizes are dropped when that happens because they no longer describe
 *      the new grid, and the dividers rebuild themselves for the new shape.
 *
 * Track sizes are stored in pixels of the wall's own box and re-normalised on
 * resize, so the proportions the operator chose survive a viewport change.
 */

interface Props {
  plate: string;
  layout: LayoutCount;
  channels: RecordingChannel[];
  channelIds: CameraId[];
  index: RecordingIndex | null;
  status: "idle" | "loading" | "ready" | "error";
  cursorMs: number;
  timestamp: string;
  activeChannel: CameraId | null;
  mutedChannels: Set<string>;
  fullscreenChannel: CameraId | null;
  onActivate: (channel: CameraId) => void;
  onToggleMute: (channel: CameraId) => void;
  onFullscreen: (channel: CameraId | null) => void;
  /** Bumped when the operator asks to reset the panel sizes. */
  resetKey: number;
}

const MIN_TRACK_PX = 90;

export function CameraWall({
  plate,
  layout,
  channels,
  channelIds,
  index,
  status,
  cursorMs,
  timestamp,
  activeChannel,
  mutedChannels,
  fullscreenChannel,
  onActivate,
  onToggleMute,
  onFullscreen,
  resetKey,
}: Props) {
  const geometry = LAYOUT_GEOMETRY[layout];
  const totalSlots = layout;

  const wallRef = useRef<HTMLDivElement>(null);
  /** Column widths and row heights as fractions (0–1), null = equal tracks. */
  const [cols, setCols] = useState<number[] | null>(null);
  const [rows, setRows] = useState<number[] | null>(null);

  /* Drop custom tracks when the grid shape changes or a reset is requested. */
  useEffect(() => {
    setCols(null);
    setRows(null);
  }, [layout, resetKey]);

  const colFractions = cols ?? Array.from({ length: geometry.cols }, () => 1 / geometry.cols);
  const rowFractions = rows ?? Array.from({ length: geometry.rows }, () => 1 / geometry.rows);

  /**
   * Move the boundary between track `k` and `k+1` to `targetFraction` of the
   * wall, keeping every other track untouched. Only the two neighbours of the
   * divider trade size, which is what makes the drag feel local and predictable.
   */
  const moveBoundary = useCallback(
    (axis: "col" | "row", k: number, targetFraction: number) => {
      const box = wallRef.current?.getBoundingClientRect();
      if (!box) return;
      const total = axis === "col" ? box.width : box.height;
      if (total <= 0) return;

      const setter = axis === "col" ? setCols : setRows;
      const count = axis === "col" ? geometry.cols : geometry.rows;

      setter((prev) => {
        const base = prev ?? Array.from({ length: count }, () => 1 / count);
        const offsetBefore = base.slice(0, k).reduce((n, f) => n + f, 0);
        const pair = base[k] + base[k + 1];
        const minFrac = Math.min(0.4, MIN_TRACK_PX / total);

        /* The first track takes all the slack; the pair's total never changes. */
        const first = Math.min(pair - minFrac, Math.max(minFrac, targetFraction - offsetBefore));
        const next = [...base];
        next[k] = first;
        next[k + 1] = pair - first;

        const sum = next.reduce((n, f) => n + f, 0);
        return next.map((f) => f / sum);
      });
    },
    [geometry.cols, geometry.rows]
  );

  /* Split slots across the grid, filling row-major like the device channels. */
  const slots = Array.from({ length: totalSlots }, (_, i) => channelIds[i] ?? null);

  const gridTemplateColumns = colFractions.map((f) => `minmax(0, ${f}fr)`).join(" ");
  const gridTemplateRows = rowFractions.map((f) => `minmax(0, ${f}fr)`).join(" ");

  const gap = layout >= 9 ? 4 : 6;

  return (
    <div ref={wallRef} className="relative min-h-0 min-w-0 flex-1">
      <div
        className="grid h-full w-full"
        style={{ gridTemplateColumns, gridTemplateRows, gap }}
      >
        {slots.map((channelId, i) => {
          const channel = channels.find((c) => c.id === channelId) ?? null;
          const state: PanelState = panelStateFor(index, status, channel, channelId, cursorMs);
          return (
            <RecordingCameraPanel
              key={channelId ?? `slot-${i}`}
              plate={plate}
              channel={channel}
              channelId={channelId}
              state={state}
              active={!!channelId && activeChannel === channelId}
              dense={layout >= 9}
              muted={channelId ? mutedChannels.has(channelId) : true}
              timestamp={timestamp}
              onActivate={() => channelId && onActivate(channelId)}
              onToggleMute={() => channelId && onToggleMute(channelId)}
              onFullscreen={() =>
                channelId && onFullscreen(fullscreenChannel === channelId ? null : channelId)
              }
              fullscreen={!!channelId && fullscreenChannel === channelId}
            />
          );
        })}
      </div>

      {/* ---- Column dividers, rendered over the seams ---- */}
      {geometry.cols > 1 &&
        Array.from({ length: geometry.cols - 1 }, (_, k) => (
          <div
            key={`col-${k}`}
            className="pointer-events-none absolute inset-y-0 z-20"
            style={{ left: `${fractionBoundary(colFractions, k) * 100}%` }}
          >
            <div className="pointer-events-auto h-full -translate-x-1/2">
              <SplitHandle
                orientation="vertical"
                label={`Resize camera columns ${k + 1} and ${k + 2}`}
                onDrag={dragHandler("col", k)}
                onNudge={nudgeHandler("col", k)}
                className={cn("h-full w-px bg-white/25 hover:bg-electric-400", "rounded-none")}
              />
            </div>
          </div>
        ))}

      {/* ---- Row dividers ---- */}
      {geometry.rows > 1 &&
        Array.from({ length: geometry.rows - 1 }, (_, k) => (
          <div
            key={`row-${k}`}
            className="pointer-events-none absolute inset-x-0 z-20"
            style={{ top: `${fractionBoundary(rowFractions, k) * 100}%` }}
          >
            <div className="pointer-events-auto w-full -translate-y-1/2">
              <SplitHandle
                orientation="horizontal"
                label={`Resize camera rows ${k + 1} and ${k + 2}`}
                onDrag={dragHandler("row", k)}
                onNudge={nudgeHandler("row", k)}
                className="h-px w-full bg-white/25 hover:bg-electric-400"
              />
            </div>
          </div>
        ))}
    </div>
  );

  /** Pointer drag: convert client pixels into a boundary fraction. */
  function dragHandler(axis: "col" | "row", k: number) {
    return (clientPx: number) => {
      const box = wallRef.current?.getBoundingClientRect();
      if (!box) return;
      const total = axis === "col" ? box.width : box.height;
      const origin = axis === "col" ? box.left : box.top;
      if (total <= 0) return;
      moveBoundary(axis, k, (clientPx - origin) / total);
    };
  }

  /** Keyboard nudge: shift the boundary by a pixel delta. */
  function nudgeHandler(axis: "col" | "row", k: number) {
    const fractions = axis === "col" ? colFractions : rowFractions;
    return (deltaPx: number) => {
      const box = wallRef.current?.getBoundingClientRect();
      if (!box) return;
      const total = axis === "col" ? box.width : box.height;
      if (total <= 0) return;
      moveBoundary(axis, k, fractionBoundary(fractions, k) + deltaPx / total);
    };
  }
}

/** Cumulative fraction at which the boundary between track k and k+1 sits. */
function fractionBoundary(fractions: number[], k: number): number {
  return fractions.slice(0, k + 1).reduce((n, f) => n + f, 0);
}
