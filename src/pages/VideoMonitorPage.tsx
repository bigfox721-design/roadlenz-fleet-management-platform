import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFleet } from "@/context/FleetContext";
import { videoProfile, type CameraId } from "@/data/videoCameras";
import { useVideoWall } from "@/hooks/useVideoWall";
import { VehicleChannelSidebar, type SelectedCamera } from "@/components/video/VehicleChannelSidebar";
import { VideoGrid } from "@/components/video/VideoGrid";
import { VideoToolbar } from "@/components/video/VideoToolbar";
import { VideoMap } from "@/components/video/VideoMap";
import { SplitHandle } from "@/components/video/SplitHandle";
import { useVideoLayout } from "@/hooks/useVideoLayout";
import { VideoPlayerFullscreen } from "@/components/video/VideoPanel";
import { PlaybackControls } from "@/components/video/PlaybackControls";
import { VideoInfoPanel, type InfoTab } from "@/components/video/VideoInfoPanel";
import { DEMO_MODE } from "@/data/videoStream";
import { primaryPlate, scopeVehicles, type VehicleScope } from "@/data/videoSelection";
import { clearActivePanels, publishActivePanels } from "@/lib/panelActivity";
import type { CommandRecord } from "@/data/videoDemo";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/*
 * VIDEO MONITOR
 *
 * Regions: navigator | (video wall + map) | playback | information panel, with
 * the platform's own header and fixed status footer supplied by AppLayout.
 *
 * The three viewing modes change only which regions are rendered — panel
 * assignments live in `useVideoWall`, which is not remounted on mode change, so
 * switching Camera + Map -> Camera Only -> Map Only and back preserves every
 * camera the operator placed.
 */

/**
 * Vertical budget, as shares of the workspace rather than fixed pixels so the
 * camera area scales with the viewport instead of shrinking on short screens:
 *
 *   toolbar   44px  (fixed — it is the control surface)
 *   playback  36px  (fixed — a slim transport)
 *   info      24% of the space below the toolbar, draggable 12–52%
 *   cameras   everything left, which is >= 55% at 1365x768
 */
const PLAYBACK_H = 36;

export default function VideoMonitorPage() {
  const { vehicles, selectVehicle, selectedPlate } = useFleet();

  const [picked, setPicked] = useState<SelectedCamera | null>(null);
  /**
   * THE selection. One list drives the navigator highlight, the map selection,
   * the playback bar and all three information-panel tabs, so they cannot
   * disagree about which vehicle is being looked at.
   */
  const [selected, setSelected] = useState<string[]>([]);
  const [audioOn, setAudioOn] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [commandLog, setCommandLog] = useState<CommandRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoTab>("gps");
  const [infoCollapsed, setInfoCollapsed] = useState(false);
  const [infoExpanded, setInfoExpanded] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const monitorRef = useRef<HTMLDivElement>(null);
  const [wallFullscreen, setWallFullscreen] = useState(false);

  const toggleWallFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await monitorRef.current?.requestFullscreen();
  }, []);

  useEffect(() => {
    const syncFullscreen = () => setWallFullscreen(document.fullscreenElement === monitorRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  /** Camera/map split and workspace/information split, both draggable. */
  const layout = useVideoLayout();
  const splitAreaRef = useRef<HTMLDivElement>(null);
  const verticalAreaRef = useRef<HTMLDivElement>(null);

  const byPlate = useMemo(() => new Map(vehicles.map((v) => [v.plate, v])), [vehicles]);

  const scope: VehicleScope = useMemo(
    () => ({ plates: selected, multi: selected.length > 1 }),
    [selected]
  );
  const scopedVehicles = useMemo(() => scopeVehicles(vehicles, scope), [vehicles, scope]);
  /** The one vehicle the single-vehicle surfaces (map card, playback) follow. */
  const focusedPlate = primaryPlate(scope);

  /* Selection actions: replace (single pick) or toggle (multi pick). */
  const selectOne = useCallback((plate: string) => setSelected([plate]), []);
  const toggleSelected = useCallback(
    (plate: string) =>
      setSelected((prev) => (prev.includes(plate) ? prev.filter((p) => p !== plate) : [...prev, plate])),
    []
  );
  const setSelectedMany = useCallback((plates: string[], on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const p of plates) {
        if (on) next.add(p);
        else next.delete(p);
      }
      return [...next];
    });
  }, []);

  /* Follow the shell's vehicle selection when it changes elsewhere in the app. */
  useEffect(() => {
    if (selectedPlate) setSelected((prev) => (prev.includes(selectedPlate) ? prev : [selectedPlate]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlate]);

  const channelHealth = useCallback(
    (plate: string, channel: CameraId) => {
      const v = byPlate.get(plate);
      if (!v) return "offline" as const;
      if (v.status === "offline") return "offline" as const;
      const c = videoProfile(v).channels.find((x) => x.id === channel);
      if (!c) return "disconnected" as const;
      return c.health;
    },
    [byPlate]
  );

  const wall = useVideoWall({ channelHealth });
  const mode = wall.viewMode;

  const onWall = useMemo(
    () => new Set(wall.panels.filter((p) => p.assignment).map((p) => `${p.assignment!.plate}:${p.assignment!.channel}`)),
    [wall.panels]
  );

  /* ---------------- assignment ---------------- */

  const targetPanel = useCallback(
    () =>
      wall.panels[wall.activePanel]?.assignment === null
        ? wall.activePanel
        : wall.panels.find((p) => p.assignment === null)?.index ?? wall.activePanel,
    [wall.panels, wall.activePanel]
  );

  const handleSelectCamera = useCallback(
    (camera: SelectedCamera | null) => {
      setPicked(camera);
      if (!camera) return;
      wall.assign(targetPanel(), { plate: camera.plate, channel: camera.channel });
      /* A camera pick is a vehicle pick: keep the context in step. */
      selectOne(camera.plate);
    },
    [wall, targetPanel]
  );

  /** Map click: makes that vehicle the selection and syncs the shell + panels. */
  const handleMapSelect = useCallback(
    (plate: string) => {
      selectOne(plate);
      selectVehicle(plate);
    },
    [selectOne, selectVehicle]
  );

  /* ---------------- toolbar actions ---------------- */

  const handleSnapshotAll = useCallback(() => {
    for (const p of wall.panels) if (p.assignment) wall.takeSnapshot(p.index);
  }, [wall]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    wall.refresh();
    setTimeout(() => setRefreshing(false), 600);
  }, [wall]);

  const handleAudio = useCallback(() => {
    setAudioOn((on) => {
      wall.muteAll(on);
      return !on;
    });
  }, [wall]);

  const handleExport = useCallback((csv: string, rowCount: number, plate: string | null) => {
    /* Real file download: the CSV is generated from the rows on screen. */
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roadlenz-gps-${plate ?? "selection"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported ${rowCount} GPS row${rowCount === 1 ? "" : "s"} for ${plate ?? `${scope.plates.length} vehicles`}.`);
    setTimeout(() => setExportNotice(null), 4000);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && wall.fullscreenPanel !== null) wall.setFullscreenPanel(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [wall.fullscreenPanel]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- draggable split ---------------- */

  /* ---------------- resizable splits ---------------- */

  const dragCameraMap = useCallback(
    (clientX: number) => {
      const el = splitAreaRef.current;
      if (el) layout.setSplitFromPointer(clientX, el.getBoundingClientRect());
    },
    [layout]
  );

  const nudgeCameraMap = useCallback(
    (delta: number) => {
      const el = splitAreaRef.current;
      if (el) layout.nudgeSplit(delta, el.getBoundingClientRect().width);
    },
    [layout]
  );

  const dragWorkspaceInfo = useCallback(
    (clientY: number) => {
      const el = verticalAreaRef.current;
      if (el) layout.setInfoFromPointer(clientY, el.getBoundingClientRect());
    },
    [layout]
  );

  const nudgeWorkspaceInfo = useCallback(
    (delta: number) => {
      const el = verticalAreaRef.current;
      if (el) layout.nudgeInfo(delta, el.getBoundingClientRect().height);
    },
    [layout]
  );

  /* ---------------- derived ---------------- */

  const activeCamera = wall.panels[wall.activePanel];
  const fullscreen = wall.fullscreenPanel !== null ? wall.panels[wall.fullscreenPanel] : null;
  const fullscreenVehicle = fullscreen?.assignment ? byPlate.get(fullscreen.assignment.plate) ?? null : null;

  /* Keep the global footer's "Active Panels" figure truthful. */
  useEffect(() => {
    publishActivePanels(wall.activeCount);
  }, [wall.activeCount]);
  useEffect(() => () => clearActivePanels(), []);

  const showVideo = mode !== "map";
  const showMap = mode !== "camera";

  return (
    <div ref={monitorRef} className={`relative flex ${wallFullscreen ? "h-screen w-screen" : "h-full w-full"} min-h-0 flex-col overflow-hidden bg-page`}>
      {/* ---------------- Top: navigator + monitoring ---------------- */}
      <div className="flex min-h-0 flex-1">
        <VehicleChannelSidebar
          vehicles={vehicles}
          selected={picked}
          onSelectCamera={handleSelectCamera}
          onWall={onWall}
          checked={new Set(selected)}
          onToggleChecked={toggleSelected}
          onSetChecked={setSelectedMany}
          focusedPlate={focusedPlate}
          onFocusVehicle={selectOne}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
        />

        <section className="flex min-w-0 flex-1 flex-col">
          <VideoToolbar
            mode={wall.viewMode}
            onMode={wall.setViewMode}
            layout={wall.layout}
            onLayout={wall.setLayout}
            quality={wall.quality}
            onQuality={wall.applyQuality}
            activeCount={wall.activeCount}
            onRefresh={handleRefresh}
            refreshing={refreshing}
            audioOn={audioOn}
            onAudio={handleAudio}
            onSnapshotAll={handleSnapshotAll}
            onClearPanels={wall.clearAll}
            onClearAll={() => {
              wall.clearAll();
              setSelected([]);
              setPicked(null);
            }}
            onResetLayout={layout.reset}
            onSettings={() => setSettingsOpen(true)}
            onFullscreen={toggleWallFullscreen}
            fullscreen={wallFullscreen}
          />

          {/* Picked-camera hint */}
          {showVideo && picked && (
            <div className="flex h-6 shrink-0 items-center gap-1.5 border-b border-electric-100 bg-electric-50 px-2 text-xs text-electric-800">
              <span className="font-semibold">Picked:</span>
              <span className="rounded-sm bg-white px-1 font-semibold tabular-nums">{picked.plate}</span>
              <span className="rounded-sm bg-white px-1 font-semibold">{picked.channel}</span>
              <span className="text-electric-700/80">
                {onWall.has(`${picked.plate}:${picked.channel}`) ? "already on the wall" : "assigned to the next free panel"}
              </span>
              <button
                type="button"
                onClick={() => wall.assign(targetPanel(), { plate: picked.plate, channel: picked.channel })}
                className="ml-auto rounded-sm border border-electric-300 bg-white px-1.5 py-px font-semibold text-electric-700 hover:bg-electric-50"
              >
                Assign to active panel
              </button>
              <button type="button" onClick={() => setPicked(null)} className="text-electric-600 hover:text-electric-800">
                clear
              </button>
            </div>
          )}

          {/* Monitoring area + information panel form one measured column so the
              horizontal divider can translate pointer position into a share. */}
          <div ref={verticalAreaRef} className="flex min-h-0 flex-1 flex-col">
            {/* Workspace: video and/or map, with a draggable vertical divider */}
            <div
              ref={splitAreaRef}
              className="relative flex min-h-0 min-w-0 flex-1"
            >
              {showVideo && (
                <div
                  className="flex min-w-0 flex-col"
                  style={showMap ? { width: `${layout.splitPct}%`, flex: "0 0 auto" } : { flex: "1 1 0%" }}
                >
                  <VideoGrid
                    panels={wall.panels}
                    layout={wall.layout}
                    quality={wall.quality}
                    vehiclesByPlate={byPlate}
                    activePanel={wall.activePanel}
                    onActivate={wall.setActivePanel}
                    onClear={wall.clearPanel}
                    onTogglePlay={wall.togglePlay}
                    onToggleMute={wall.toggleMute}
                    onSnapshot={wall.takeSnapshot}
                    onFullscreen={wall.setFullscreenPanel}
                  />
                </div>
              )}

              {showVideo && showMap && (
                <SplitHandle
                  orientation="vertical"
                  label="Resize camera and map areas"
                  onDrag={dragCameraMap}
                  onNudge={nudgeCameraMap}
                  valueNow={Math.round(layout.splitPct)}
                  valueMin={42}
                  valueMax={86}
                />
              )}

              {showMap && (
                <div className="flex min-w-0 flex-1">
                  <VideoMap vehicles={vehicles} selectedPlate={focusedPlate} onSelect={handleMapSelect} fill />
                </div>
              )}
            </div>

            {/* Playback transport (video modes only) */}
            {showVideo && (
              <div style={{ height: PLAYBACK_H }} className="shrink-0">
                <PlaybackControls
                  plate={activeCamera?.assignment?.plate ?? null}
                  channel={(activeCamera?.assignment?.channel as CameraId) ?? null}
                  canFullscreen={wall.activeCount > 0}
                  onFullscreen={() => {
                    const first = wall.panels.find((p) => p.assignment);
                    if (first) wall.setFullscreenPanel(first.index);
                  }}
                />
              </div>
            )}

            {/* Horizontal divider: workspace height vs information panel height */}
            {!infoExpanded && (
              <SplitHandle
                orientation="horizontal"
                label="Resize camera workspace and information panel"
                onDrag={dragWorkspaceInfo}
                onNudge={nudgeWorkspaceInfo}
                valueNow={Math.round(layout.infoPct)}
                valueMin={12}
                valueMax={Math.round(layout.infoMaxPct)}
              />
            )}

            {/* Bottom information panel */}
            <VideoInfoPanel
              vehicles={scopedVehicles}
              scope={scope}
              commands={commandLog}
              onCommands={setCommandLog}
              tab={infoTab}
              onTab={setInfoTab}
              collapsed={infoCollapsed}
              onToggleCollapsed={() => {
                setInfoCollapsed((c) => !c);
                setInfoExpanded(false);
              }}
              expanded={infoExpanded}
              onToggleExpanded={() => setInfoExpanded((e) => !e)}
              onExport={handleExport}
              heightPct={layout.infoPct}
            />
          </div>
        </section>
      </div>

      {/* ---------------- Expanded player ---------------- */}
      {fullscreen && fullscreen.assignment && fullscreenVehicle && (
        <VideoPlayerFullscreen
          panel={fullscreen}
          channel={videoProfile(fullscreenVehicle).channels.find((c) => c.id === fullscreen.assignment!.channel) ?? null}
          quality={wall.quality}
          onClose={() => wall.setFullscreenPanel(null)}
          onTogglePlay={() => wall.togglePlay(fullscreen.index)}
          onToggleMute={() => wall.toggleMute(fullscreen.index)}
          onSnapshot={() => wall.takeSnapshot(fullscreen.index)}
        />
      )}

      {/* ---------------- Grid shrink confirmation ---------------- */}
      <Dialog open={wall.pendingLayout !== null} onOpenChange={(o) => !o && wall.cancelLayout()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reduce the video grid?</DialogTitle>
            <DialogDescription>
              Panels beyond {wall.pendingLayout} hold camera assignments.
            </DialogDescription>
          </DialogHeader>
          <div className="px-4 py-3 text-xs leading-4 text-navy-700">
            <p className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1.5 text-xs text-orange-800">
              Switching to {wall.pendingLayout} panels will remove the camera{" "}
              {(() => {
                const lost = wall.panels
                  .slice(wall.pendingLayout ?? 0)
                  .filter((p) => p.assignment)
                  .map((p) => p.index + 1);
                return lost.length === 1 ? `assigned to panel ${lost[0]}` : `assignments in panels ${lost.join(", ")}`;
              })()}
              . This cannot be undone.
            </p>
          </div>
          <div className="flex justify-end gap-1.5 border-t border-navy-100 px-4 py-2">
            <Button variant="outline" size="sm" onClick={wall.cancelLayout} aria-label="Keep current layout">
              Keep layout
            </Button>
            <Button variant="danger" size="sm" onClick={wall.confirmLayout} aria-label="Confirm grid reduction">
              Reduce grid
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ---------------- Settings ---------------- */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Video settings</DialogTitle>
            <DialogDescription>Applies to every open panel.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 px-4 py-3 text-xs text-navy-700">
            <Row label="Viewing mode">
              <span className="font-semibold">
                {wall.viewMode === "camera" ? "Camera Only" : wall.viewMode === "map" ? "Map Only" : "Camera + Map"}
              </span>
            </Row>
            <Row label="Stream mode">
              <span className="font-semibold">{wall.quality === "main" ? "Main Stream" : "Sub Stream"}</span>
            </Row>
            <Row label="Stream source">
              <span className="font-semibold text-orange-700">
                {DEMO_MODE ? "None — demonstration mode" : "Gateway connected"}
              </span>
            </Row>
            <Row label="Active panels">
              <span className="font-semibold tabular-nums">
                {wall.activeCount} of {wall.layout}
              </span>
            </Row>
            <Row label="Recording">
              <span className="font-semibold text-navy-500">Not available — no recording service</span>
            </Row>
            <Row label="Microphone">
              <span className="font-semibold text-navy-500">Not available — no capture path</span>
            </Row>
            <Row label="Selected vehicle">
              <span className="font-semibold">{scope.plates.length === 0 ? "None" : scope.multi ? `${scope.plates.length} vehicles` : focusedPlate}</span>
            </Row>
            <p className="rounded-md border border-navy-200 bg-navy-50 px-2 py-1.5 text-xs leading-4 text-navy-600">
              No MDVR gateway is connected, so panels show simulated placeholders rather than footage. Stream URLs are
              issued per session by the backend once RTSP/HLS/WebRTC publishing is configured.
            </p>
          </div>
          <div className="flex justify-end gap-1.5 border-t border-navy-100 px-4 py-2">
            <Button variant="outline" size="sm" onClick={() => setSettingsOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setSettingsOpen(false);
                wall.refresh();
              }}
            >
              Apply &amp; reconnect
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {exportNotice && (
        <div
          role="status"
          data-export-notice
          className="pointer-events-none absolute bottom-8 right-3 z-[1000] rounded-md border border-green-200 bg-green-50 px-2.5 py-1.5 text-xs font-medium text-green-800 shadow-sm"
        >
          {exportNotice}
        </div>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-navy-100 pb-1.5">
      <span className="text-navy-500">{label}</span>
      {children}
    </div>
  );
}
