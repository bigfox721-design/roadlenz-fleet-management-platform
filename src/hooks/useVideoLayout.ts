import { useCallback, useRef, useState } from "react";

/*
 * VIDEO MONITOR LAYOUT
 *
 * Owns the two dimensions the operator can drag:
 *
 *   splitPct  — camera x map, as a percentage of the workspace width
 *   infoPct   — workspace x information panel, as a percentage of the height
 *               available beneath the toolbar
 *
 * Both are percentages, so they adapt to the viewport instead of pinning the
 * layout to one screen size. Both are also clamped so neither region can be
 * dragged away: the camera grid always keeps a usable height and width.
 *
 * Values live here rather than in the page so they survive tab changes, grid
 * layout changes and mode switches without being reset.
 */

export const CAMERA_MIN_PCT = 42;
export const CAMERA_MAX_PCT = 86;

/** The information panel never grows past this share of the workspace. */
export const INFO_MIN_PCT = 12;
export const INFO_MAX_PCT = 52;

/**
 * Camera + map must keep at least this share of the application height, at any
 * viewport size. This is a hard floor: the horizontal divider cannot be dragged
 * past the point where the camera workspace drops below it.
 */
export const WORKSPACE_MIN_PCT = 55;

/** Playback strip (36px) plus the horizontal divider (4px). */
const INFO_CHROME_PX = 40;
/** Status footer below the measured region (h-9). */
const FOOTER_PX = 36;

export interface VideoLayout {
  splitPct: number;
  infoPct: number;
  /** Largest info share currently allowed by the workspace floor, in percent. */
  infoMaxPct: number;
  setSplitFromPointer: (clientX: number, areaRect: DOMRect) => void;
  nudgeSplit: (deltaPx: number, areaWidth: number) => void;
  setInfoFromPointer: (clientY: number, areaRect: DOMRect) => void;
  nudgeInfo: (deltaPx: number, areaHeight: number) => void;
  reset: () => void;
}

const DEFAULT_SPLIT = 68;
const DEFAULT_INFO = 26;

/**
 * Highest information-panel share that still leaves WORKSPACE_MIN_PCT of the
 * application height to the cameras. `rect` is the region between the toolbar
 * and the status footer.
 */
function infoCeiling(rect: DOMRect | null): number {
  if (!rect || rect.height <= 0) return INFO_MAX_PCT;
  const appHeight = rect.bottom + FOOTER_PX;
  const workspaceFloor = (WORKSPACE_MIN_PCT / 100) * appHeight;
  const allowedPx = rect.height - INFO_CHROME_PX - workspaceFloor;
  const pct = (allowedPx / rect.height) * 100;
  return Math.min(INFO_MAX_PCT, Math.max(INFO_MIN_PCT, pct));
}

export function useVideoLayout(): VideoLayout {
  const [splitPct, setSplitPct] = useState(DEFAULT_SPLIT);
  const [infoPct, setInfoPct] = useState(DEFAULT_INFO);
  /** Last measured areas, so keyboard nudges clamp like pointer drags. */
  const lastArea = useRef<{ split: DOMRect | null; info: DOMRect | null }>({ split: null, info: null });
  const [infoMaxPct, setInfoMaxPct] = useState(INFO_MAX_PCT);

  const setSplitFromPointer = useCallback((clientX: number, rect: DOMRect) => {
    if (rect.width <= 0) return;
    lastArea.current.split = rect;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.min(CAMERA_MAX_PCT, Math.max(CAMERA_MIN_PCT, pct)));
  }, []);

  const nudgeSplit = useCallback((deltaPx: number, areaWidth: number) => {
    if (areaWidth <= 0) return;
    setSplitPct((p) => Math.min(CAMERA_MAX_PCT, Math.max(CAMERA_MIN_PCT, p + (deltaPx / areaWidth) * 100)));
  }, []);

  const setInfoFromPointer = useCallback((clientY: number, rect: DOMRect) => {
    if (rect.height <= 0) return;
    lastArea.current.info = rect;
    const ceiling = infoCeiling(rect);
    setInfoMaxPct(ceiling);
    /* Rect is the region below the toolbar: workspace + information panel. */
    const fromBottomPct = ((rect.bottom - clientY) / rect.height) * 100;
    setInfoPct(Math.min(ceiling, Math.max(INFO_MIN_PCT, fromBottomPct)));
  }, []);

  const nudgeInfo = useCallback((deltaPx: number, areaHeight: number) => {
    if (areaHeight <= 0) return;
    const ceiling = infoCeiling(lastArea.current.info);
    setInfoMaxPct(ceiling);
    /* Dragging down grows the information panel, so invert the delta. */
    setInfoPct((p) => Math.min(ceiling, Math.max(INFO_MIN_PCT, p - (deltaPx / areaHeight) * 100)));
  }, []);

  const reset = useCallback(() => {
    setSplitPct(DEFAULT_SPLIT);
    setInfoPct(DEFAULT_INFO);
    setInfoMaxPct(INFO_MAX_PCT);
  }, []);

  return { splitPct, infoPct, infoMaxPct, setSplitFromPointer, nudgeSplit, setInfoFromPointer, nudgeInfo, reset };
}
