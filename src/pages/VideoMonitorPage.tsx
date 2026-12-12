import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFleet } from "@/context/FleetContext";
import { isVideoCapable, videoProfile, type CameraId } from "@/data/videoCameras";
import { useVideoWall } from "@/hooks/useVideoWall";
import { VehicleChannelSidebar, type SelectedCamera } from "@/components/video/VehicleChannelSidebar";
import { VideoGrid } from "@/components/video/VideoGrid";
import { VideoToolbar } from "@/components/video/VideoToolbar";
import { VideoMap } from "@/components/video/VideoMap";
import { VideoStatusBar } from "@/components/video/VideoStatusBar";
import { VideoPlayerFullscreen } from "@/components/video/VideoPanel";
import { PlaybackControls } from "@/components/video/PlaybackControls";
import { VideoInfoPanel, type InfoTab } from "@/components/video/VideoInfoPanel";
import { DEMO_MODE } from "@/data/videoStream";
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

/** Fixed heights for the bottom regions, so the grid gets everything left over. */
const PLAYBACK_H = 28;
const INFO_H = 150;

/** Minimum / maximum for the draggable camera-vs-map split, in percent. */
const SPLIT_MIN = 40;
const SPLIT_MAX = 80;

export default function VideoMonitorPage() {
  const { vehicles, selectVehicle, selectedPlate, lastUpdated } = useFleet();

  const [picked, setPicked] = useState<SelectedCamera | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [focusedPlate, setFocusedPlate] = useState<string | null>(selectedPlate ?? null);
  const [audioOn, setAudioOn] = useState(true);
  const [micOn, setMicOn] = useState(false);
  const [realtime, setRealtime] = useState(true);
  const [recording, setRecording] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoTab>("gps");
  const [infoCollapsed, setInfoCollapsed] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  /** Camera : map split of the remaining width, draggable in Camera + Map mode. */
  const [splitPct, setSplitPct] = useState(67);
  const splitAreaRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const byPlate = useMemo(() => new Map(vehicles.map((v) => [v.plate, v])), [vehicles]);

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
      setFocusedPlate(camera.plate);
    },
    [wall, targetPanel]
  );

  const handleSetChecked = useCallback((plates: string[], value: boolean) => {
    setChecked((prev) => {
      const next = new Set(prev);
      for (const p of plates) {
        if (value) next.add(p);
        else next.delete(p);
      }
      return next;
    });
  }, []);

  const toggleChecked = useCallback((plate: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(plate)) next.delete(plate);
      else next.add(plate);
      return next;
    });
  }, []);

  const handleMapSelect = useCallback(
    (plate: string) => {
      setFocusedPlate(plate);
      selectVehicle(plate);
    },
    [selectVehicle]
  );

  const handleLocate = useCallback(
    (plate: string) => {
      setFocusedPlate(plate);
      selectVehicle(plate);
    },
    [selectVehicle]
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

  const handleExport = useCallback((csv: string) => {
    /* Real file download: the CSV is generated from the rows on screen. */
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roadlenz-gps-monitor-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported ${csv.split("\n").length - 1} GPS rows to CSV.`);
    setTimeout(() => setExportNotice(null), 4000);
  }, []);

  /* Real-time mode re-requests sessions periodically. */
  useEffect(() => {
    if (!realtime) return;
    const id = setInterval(() => wall.refresh(), 30_000);
    return () => clearInterval(id);
  }, [realtime]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && wall.fullscreenPanel !== null) wall.setFullscreenPanel(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [wall.fullscreenPanel]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- draggable split ---------------- */

  const startDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    dragging.current = true;
    const onMove = (ev: MouseEvent) => {
      if (!dragging.current || !splitAreaRef.current) return;
      const rect = splitAreaRef.current.getBoundingClientRect();
      if (rect.width === 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, pct)));
    };
    const onUp = () => {
      dragging.current = false;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, []);

  /* ---------------- derived ---------------- */

  const onlineVideoCapable = useMemo(() => {
    const scope = checked.size > 0 ? [...checked] : vehicles.map((v) => v.plate);
    return scope.reduce((n, plate) => {
      const v = byPlate.get(plate);
      return n + (v && isVideoCapable(v) ? 1 : 0);
    }, 0);
  }, [checked, byPlate, vehicles]);

  const activeCamera = wall.panels[wall.activePanel];
  const fullscreen = wall.fullscreenPanel !== null ? wall.panels[wall.fullscreenPanel] : null;
  const fullscreenVehicle = fullscreen?.assignment ? byPlate.get(fullscreen.assignment.plate) ?? null : null;

  const showVideo = mode !== "map";
  const showMap = mode !== "camera";

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-page">
      {/* ---------------- Top: navigator + monitoring ---------------- */}
      <div className="flex min-h-0 flex-1">
        <VehicleChannelSidebar
          vehicles={vehicles}
          selected={picked}
          onSelectCamera={handleSelectCamera}
          onWall={onWall}
          checked={checked}
          onToggleChecked={toggleChecked}
          onSetChecked={handleSetChecked}
          focusedPlate={focusedPlate}
          onFocusVehicle={setFocusedPlate}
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
            micOn={micOn}
            onMic={() => setMicOn((m) => !m)}
            realtime={realtime}
            onRealtime={() => setRealtime((r) => !r)}
            recording={recording}
            onRecording={() => setRecording((r) => !r)}
            onSnapshotAll={handleSnapshotAll}
            onClearAll={wall.clearAll}
            onSettings={() => setSettingsOpen(true)}
            onFullscreen={() => {
              const first = wall.panels.find((p) => p.assignment);
              if (first) wall.setFullscreenPanel(first.index);
            }}
          />

          {/* Picked-camera hint */}
          {showVideo && picked && (
            <div className="flex h-6 shrink-0 items-center gap-1.5 border-b border-electric-100 bg-electric-50 px-2 text-[10px] text-electric-800">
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

          {/* Monitoring area: video and/or map, with a draggable divider */}
          <div ref={splitAreaRef} className="relative flex min-h-0 flex-1">
            {showVideo && (
              <div
                className="flex min-w-0 flex-col"
                style={showMap ? { width: `${splitPct}%`, flex: "0 0 auto" } : { flex: "1 1 0%" }}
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

            {/* Drag handle between video and map */}
            {showVideo && showMap && (
              <div
                onMouseDown={startDrag}
                role="separator"
                aria-label="Resize camera and map areas"
                aria-orientation="vertical"
                title="Drag to resize"
                className="group relative w-1 shrink-0 cursor-col-resize bg-navy-200 transition-colors hover:bg-electric-400"
              >
                <span className="absolute inset-y-0 -left-1 -right-1" />
                <span className="pointer-events-none absolute left-1/2 top-1/2 h-6 w-px -translate-x-1/2 -translate-y-1/2 bg-navy-400 group-hover:bg-white" />
              </div>
            )}

            {showMap && (
              <div className="flex min-w-0 flex-1">
                <VideoMap
                  vehicles={vehicles}
                  selectedPlate={focusedPlate}
                  onSelect={handleMapSelect}
                  fill
                />
              </div>
            )}
          </div>

          {/* Playback transport (video modes only) */}
          {showVideo && (
            <div style={{ height: PLAYBACK_H }} className="shrink-0">
              <PlaybackControls
                plate={activeCamera?.assignment?.plate ?? null}
                channel={(activeCamera?.assignment?.channel as CameraId) ?? null}
              />
            </div>
          )}

          {/* Bottom information panel */}
          <VideoInfoPanel
            vehicles={vehicles}
            plate={focusedPlate ?? vehicles[0]?.plate ?? ""}
            tab={infoTab}
            onTab={setInfoTab}
            collapsed={infoCollapsed}
            onToggleCollapsed={() => setInfoCollapsed((c) => !c)}
            onSelectVehicle={handleLocate}
            onExport={handleExport}
            height={INFO_H}
          />
        </section>
      </div>

      {/* ---------------- Fixed status bar ---------------- */}
      <VideoStatusBar
        selectedVehicles={checked.size}
        onlineVideoCapable={onlineVideoCapable}
        activePanels={wall.activeCount}
        totalSlots={wall.layout}
        quality={wall.quality}
        playingPanels={wall.playingCount}
        assignedPanels={wall.activeCount}
        gatewayConnected={!DEMO_MODE}
        vehicles={vehicles}
        mode={wall.viewMode}
        lastUpdated={lastUpdated}
      />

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
          <div className="px-4 py-3 text-[11px] leading-4 text-navy-700">
            <p className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1.5 text-[10.5px] text-orange-800">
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
              <span className="font-semibold">{recording ? "Armed (no storage)" : "Off"}</span>
            </Row>
            <p className="rounded-md border border-navy-200 bg-navy-50 px-2 py-1.5 text-[10.5px] leading-4 text-navy-600">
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
        <div className="pointer-events-none absolute bottom-8 right-3 z-[1000] rounded-md border border-green-200 bg-green-50 px-2.5 py-1.5 text-[10.5px] font-medium text-green-800 shadow-sm">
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
