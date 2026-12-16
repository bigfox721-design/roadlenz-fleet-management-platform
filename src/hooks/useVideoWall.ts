import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CameraId } from "@/data/videoCameras";
import { requestStream, releaseStream, type StreamQuality, type StreamSession, type StreamStatus } from "@/data/videoStream";

/*
 * VIDEO WALL STATE
 *
 * Owns panel assignments and per-panel stream lifecycles. Extracted from the page
 * so the sidebar, grid, toolbar and status bar all read one source of truth.
 *
 * Invariants:
 *   - A panel either holds a { plate, channel } assignment or is empty.
 *   - The same camera is never assigned to two panels: assigning a camera that
 *     is already on the wall MOVES it rather than duplicating it.
 *   - Shrinking the layout clears the panels that no longer exist, and releases
 *     their sessions.
 */

export const LAYOUTS = [1, 2, 4, 6, 12, 15, 16, 24, 35, 40, 48, 64] as const;

/** The three monitoring modes required by the module. */
export type ViewingMode = "camera" | "both" | "map";
export type LayoutCount = (typeof LAYOUTS)[number];

/** Grid geometry per layout (columns x rows). 6 panels render as 3 x 2. */
export const LAYOUT_GEOMETRY: Record<LayoutCount, { cols: number; rows: number; label: string }> = {
  1: { cols: 1, rows: 1, label: "1 × 1" },
  2: { cols: 2, rows: 1, label: "2 × 1" },
  4: { cols: 2, rows: 2, label: "2 × 2" },
  6: { cols: 3, rows: 2, label: "2 × 3" },
  12: { cols: 4, rows: 3, label: "3 × 4" },
  15: { cols: 5, rows: 3, label: "3 × 5" },
  16: { cols: 4, rows: 4, label: "4 × 4" },
  24: { cols: 6, rows: 4, label: "4 × 6" },
  35: { cols: 7, rows: 5, label: "5 × 7" },
  40: { cols: 8, rows: 5, label: "5 × 8" },
  48: { cols: 8, rows: 6, label: "6 × 8" },
  64: { cols: 8, rows: 8, label: "8 × 8" },
};

export interface PanelAssignment {
  plate: string;
  channel: CameraId;
}

export interface PanelState {
  /** Index in the grid, 0-based. */
  index: number;
  assignment: PanelAssignment | null;
  session: StreamSession | null;
  status: StreamStatus | "idle";
  /** Reason shown when the channel cannot produce a picture. */
  reason: string | null;
  muted: boolean;
  /** True once a snapshot has been taken from this panel (demo). */
  snapshotTaken: boolean;
}

const ABORT = "AbortError";

function emptyPanel(index: number): PanelState {
  return { index, assignment: null, session: null, status: "idle", reason: null, muted: true, snapshotTaken: false };
}

export interface UseVideoWallOptions {
  /** Resolves a channel's health so the wall can show no-signal states. */
  channelHealth: (plate: string, channel: CameraId) => "online" | "disconnected" | "no-signal" | "offline";
}

export function useVideoWall({ channelHealth }: UseVideoWallOptions) {
  const [layout, setLayoutState] = useState<LayoutCount>(4);
  const [quality, setQuality] = useState<StreamQuality>("sub");
  const [panels, setPanels] = useState<PanelState[]>(() => Array.from({ length: 4 }, (_, i) => emptyPanel(i)));
  /** Panel the operator last touched, used as the default assignment target. */
  const [activePanel, setActivePanel] = useState(0);
  const [fullscreenPanel, setFullscreenPanel] = useState<number | null>(null);
  /**
   * Set when shrinking the grid would discard occupied panels. The UI asks the
   * operator to confirm before those assignments are lost.
   */
  const [pendingLayout, setPendingLayout] = useState<LayoutCount | null>(null);
  const [viewMode, setViewMode] = useState<ViewingMode>("both");

  /* One abort controller per panel so a superseded request cannot land late. */
  const controllers = useRef<Map<number, AbortController>>(new Map());
  const panelsRef = useRef(panels);
  panelsRef.current = panels;

  const patch = useCallback((index: number, next: Partial<PanelState>) => {
    setPanels((prev) => prev.map((p) => (p.index === index ? { ...p, ...next } : p)));
  }, []);

  /** Open (or reopen) the stream for a panel, honouring current quality. */
  const connect = useCallback(
    async (index: number, assignment: PanelAssignment, q: StreamQuality) => {
      const health = channelHealth(assignment.plate, assignment.channel);
      if (health !== "online") {
        patch(index, {
          assignment,
          session: null,
          status: "no-signal",
          reason:
            health === "offline"
              ? "Vehicle offline — no route to the MDVR."
              : health === "disconnected"
                ? "Camera disconnected — no video signal."
                : "No signal — the MDVR is not sending frames.",
        });
        return;
      }

      controllers.current.get(index)?.abort();
      const controller = new AbortController();
      controllers.current.set(index, controller);

      patch(index, { assignment, status: "connecting", reason: null, session: null });

      try {
        const session = await requestStream({
          plate: assignment.plate,
          channel: assignment.channel,
          quality: q,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        patch(index, { session, status: "buffering" });
        /* Simulated first-frame delay, so the loading state is real and visible
           rather than a decorative spinner. */
        await new Promise((r) => setTimeout(r, 420));
        if (controller.signal.aborted) return;
        patch(index, { status: "playing" });
      } catch (err) {
        if (err instanceof Error && err.name === ABORT) return;
        patch(index, { status: "error", reason: "The video gateway did not issue a session." });
      }
    },
    [channelHealth, patch]
  );

  /** Assign a camera to a panel. Moves it if the camera is already on the wall. */
  const assign = useCallback(
    (index: number, assignment: PanelAssignment) => {
      const existing = panelsRef.current.find(
        (p) => p.assignment?.plate === assignment.plate && p.assignment?.channel === assignment.channel
      );
      if (existing && existing.index !== index) {
        /* Never show one camera in two panels: clear the old slot first. */
        void releaseStream(existing.session);
        controllers.current.get(existing.index)?.abort();
        patch(existing.index, { assignment: null, session: null, status: "idle", reason: null });
      }
      setActivePanel(index);
      void connect(index, assignment, quality);
    },
    [connect, patch, quality]
  );

  /** Remove a camera from one panel, returning it to the empty state. */
  const clearPanel = useCallback(
    (index: number) => {
      const panel = panelsRef.current.find((p) => p.index === index);
      void releaseStream(panel?.session ?? null);
      controllers.current.get(index)?.abort();
      patch(index, { assignment: null, session: null, status: "idle", reason: null, snapshotTaken: false });
    },
    [patch]
  );

  const clearAll = useCallback(() => {
    for (const p of panelsRef.current) void releaseStream(p.session);
    controllers.current.forEach((c) => c.abort());
    controllers.current.clear();
    setPanels((prev) => prev.map((p) => emptyPanel(p.index)));
    setFullscreenPanel(null);
  }, []);

  /**
   * Change the grid. If panels beyond the new size hold cameras, the change is
   * held pending a confirmation instead of silently dropping the assignments.
   */
  const requestLayout = useCallback((next: LayoutCount) => {
    if (next >= panelsRef.current.length) {
      applyLayout(next);
      return;
    }
    const occupiedLost = panelsRef.current.slice(next).some((p) => p.assignment);
    if (occupiedLost) setPendingLayout(next);
    else applyLayout(next);
  }, []);

  const confirmLayout = useCallback(() => {
    if (pendingLayout !== null) applyLayout(pendingLayout);
    setPendingLayout(null);
  }, [pendingLayout]);

  const cancelLayout = useCallback(() => setPendingLayout(null), []);

  const applyLayout = useCallback(
    (next: LayoutCount) => {
      setLayoutState(next);
      setPanels((prev) => {
        const wanted = Array.from({ length: next }, (_, i) => prev[i] ?? emptyPanel(i));
        /* Panels beyond the new size must release their sessions. */
        prev.slice(next).forEach((p) => {
          void releaseStream(p.session);
          controllers.current.get(p.index)?.abort();
        });
        return wanted;
      });
      setActivePanel((a) => (a >= next ? 0 : a));
      setFullscreenPanel((f) => (f !== null && f >= next ? null : f));
    },
    []
  );

  /** Re-request every live panel at the current quality. */
  const applyQuality = useCallback(
    (q: StreamQuality) => {
      setQuality(q);
      for (const p of panelsRef.current) {
        if (!p.assignment) continue;
        void connect(p.index, p.assignment, q);
      }
    },
    [connect]
  );

  /** Refresh = re-issue sessions for the assigned panels (used by the toolbar). */
  const refresh = useCallback(() => {
    for (const p of panelsRef.current) {
      if (!p.assignment) continue;
      void connect(p.index, p.assignment, quality);
    }
  }, [connect, quality]);

  const togglePlay = useCallback((index: number) => {
    const panel = panelsRef.current.find((p) => p.index === index);
    if (!panel?.assignment) return;
    if (panel.status === "playing") patch(index, { status: "paused" });
    else if (panel.status === "paused" || panel.status === "error" || panel.status === "no-signal") {
      patch(index, { status: "playing", reason: null });
    }
  }, [patch]);

  const toggleMute = useCallback((index: number) => {
    const panel = panelsRef.current.find((p) => p.index === index);
    if (!panel) return;
    patch(index, { muted: !panel.muted });
  }, [patch]);

  const takeSnapshot = useCallback((index: number) => {
    patch(index, { snapshotTaken: true });
    setTimeout(() => patch(index, { snapshotTaken: false }), 1800);
  }, [patch]);

  const muteAll = useCallback((muted: boolean) => {
    setPanels((prev) => prev.map((p) => (p.assignment ? { ...p, muted } : p)));
  }, []);

  /* Release every session when the module unmounts. */
  useEffect(() => {
    const ctrls = controllers.current;
    return () => {
      ctrls.forEach((c) => c.abort());
      for (const p of panelsRef.current) void releaseStream(p.session);
    };
  }, []);

  const assigned = useMemo(() => panels.filter((p) => p.assignment), [panels]);
  const activeCount = assigned.length;
  const playingCount = panels.filter((p) => p.status === "playing").length;

  return {
    layout,
    setLayout: requestLayout,
    pendingLayout,
    confirmLayout,
    cancelLayout,
    viewMode,
    setViewMode,
    quality,
    applyQuality,
    panels,
    activePanel,
    setActivePanel,
    assign,
    clearPanel,
    clearAll,
    refresh,
    togglePlay,
    toggleMute,
    muteAll,
    takeSnapshot,
    assigned,
    activeCount,
    playingCount,
    fullscreenPanel,
    setFullscreenPanel,
  };
}

export type VideoWall = ReturnType<typeof useVideoWall>;
