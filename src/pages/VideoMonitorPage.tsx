import { useCallback, useEffect, useMemo, useState } from "react";
import { useFleet } from "@/context/FleetContext";
import { videoProfile, type CameraId } from "@/data/videoCameras";
import { isVideoCapable } from "@/data/videoCameras";
import { useVideoWall } from "@/hooks/useVideoWall";
import { VehicleChannelSidebar, type SelectedCamera } from "@/components/video/VehicleChannelSidebar";
import { VideoGrid } from "@/components/video/VideoGrid";
import { VideoToolbar } from "@/components/video/VideoToolbar";
import { VideoMap } from "@/components/video/VideoMap";
import { VideoStatusBar } from "@/components/video/VideoStatusBar";
import { VideoPlayerFullscreen } from "@/components/video/VideoPanel";
import { DEMO_MODE } from "@/data/videoStream";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/*
 * VIDEO MONITOR
 *
 * Three regions in a fixed viewport shell: navigator (280px), video wall
 * (flexible), live map (~32%). Nothing here scrolls at browser level; the only
 * scrollable element is the vehicle tree, which is the one list that can grow.
 *
 * Selecting a checkbox deliberately does NOT start video — a camera is only
 * assigned when the operator picks a channel and puts it on a panel.
 */

export default function VideoMonitorPage() {
  const { vehicles, selectVehicle, selectedPlate } = useFleet();

  const [picked, setPicked] = useState<SelectedCamera | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [focusedPlate, setFocusedPlate] = useState<string | null>(selectedPlate ?? null);
  const [audioOn, setAudioOn] = useState(true);
  const [micOn, setMicOn] = useState(false);
  const [realtime, setRealtime] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const byPlate = useMemo(() => new Map(vehicles.map((v) => [v.plate, v])), [vehicles]);

  /** Channel health lookup used by the wall to decide no-signal states. */
  const channelHealth = useCallback(
    (plate: string, channel: CameraId) => {
      const v = byPlate.get(plate);
      if (!v) return "offline" as const;
      if (v.status === "offline") return "offline" as const;
      const channelMeta = videoProfile(v).channels.find((c) => c.id === channel);
      if (!channelMeta) return "disconnected" as const;
      return channelMeta.health;
    },
    [byPlate]
  );

  const wall = useVideoWall({ channelHealth });

  /* Cameras currently on the wall, for the tree's "ON WALL" badge. */
  const onWall = useMemo(
    () => new Set(wall.panels.filter((p) => p.assignment).map((p) => `${p.assignment!.plate}:${p.assignment!.channel}`)),
    [wall.panels]
  );

  /**
   * Assign the picked channel to a panel. Uses the active panel, or the first
   * empty slot when the operator has not touched one yet.
   */
  const assignPicked = useCallback(
    (index?: number) => {
      if (!picked) return;
      const target =
        index ??
        (wall.panels[wall.activePanel]?.assignment === null
          ? wall.activePanel
          : wall.panels.find((p) => p.assignment === null)?.index ?? wall.activePanel);
      wall.assign(target, { plate: picked.plate, channel: picked.channel });
    },
    [picked, wall]
  );

  /* Picking a channel in the tree puts it on the wall immediately — that is the
     explicit "select a camera and assign it to a panel" action. */
  const handleSelectCamera = useCallback(
    (camera: SelectedCamera | null) => {
      setPicked(camera);
      if (!camera) return;
      const target =
        wall.panels[wall.activePanel]?.assignment === null
          ? wall.activePanel
          : wall.panels.find((p) => p.assignment === null)?.index ?? wall.activePanel;
      wall.assign(target, { plate: camera.plate, channel: camera.channel });
      setFocusedPlate(camera.plate);
    },
    [wall]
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

  /* Map → sidebar synchronisation. */
  const handleMapSelect = useCallback(
    (plate: string) => {
      setFocusedPlate(plate);
      selectVehicle(plate);
    },
    [selectVehicle]
  );

  const handleSnapshotAll = useCallback(() => {
    for (const p of wall.panels) if (p.assignment) wall.takeSnapshot(p.index);
  }, [wall]);

  /**
   * Settings' "apply" is the only thing that re-requests sessions, so the dialog
   * is a real control rather than a decorative panel.
   */
  const handleSettingsApply = useCallback(() => {
    setSettingsOpen(false);
    wall.refresh();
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

  /* Derived figures for the status bar. */
  const onlineVideoCapable = useMemo(() => {
    const scope = checked.size > 0 ? [...checked] : vehicles.map((v) => v.plate);
    return scope.reduce((n, plate) => {
      const v = byPlate.get(plate);
      return n + (v && isVideoCapable(v) ? 1 : 0);
    }, 0);
  }, [checked, byPlate, vehicles]);

  /* Real-time mode: re-request sessions periodically while enabled. */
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

  const focusedVehicle = focusedPlate ? byPlate.get(focusedPlate) ?? null : null;
  const fullscreen = wall.fullscreenPanel !== null ? wall.panels[wall.fullscreenPanel] : null;
  const fullscreenVehicle = fullscreen?.assignment ? byPlate.get(fullscreen.assignment.plate) ?? null : null;

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden bg-page">
      {/* ---------- Left navigator ---------- */}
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
      />

      {/* Centre + map share the width left over by the navigator, so the map's
          percentage is relative to the remaining content (30–35%), not the page. */}
      <div className="flex min-h-0 min-w-0 flex-1">
        {/* ---------- Centre ---------- */}
        <section className="flex min-w-0 flex-1 flex-col">
        <VideoToolbar
          layout={wall.layout}
          onLayout={wall.setLayout}
          quality={wall.quality}
          onQuality={wall.applyQuality}
          activeCount={wall.activeCount}
          totalSlots={wall.layout}
          onRefresh={handleRefresh}
          audioOn={audioOn}
          onAudio={handleAudio}
          micOn={micOn}
          onMic={() => setMicOn((m) => !m)}
          realtime={realtime}
          onRealtime={() => setRealtime((r) => !r)}
          onSnapshotAll={handleSnapshotAll}
          onClearAll={wall.clearAll}
          onSettings={() => setSettingsOpen(true)}
          onFullscreen={() => {
            const first = wall.panels.find((p) => p.assignment);
            if (first) wall.setFullscreenPanel(first.index);
          }}
          refreshing={refreshing}
        />

        {/* Pending-selection hint: makes the assign step explicit. */}
        {picked && (
          <div className="flex h-6 shrink-0 items-center gap-1.5 border-b border-electric-100 bg-electric-50 px-2 text-[10px] text-electric-800">
            <span className="font-semibold">Picked:</span>
            <span className="rounded-sm bg-white px-1 font-semibold tabular-nums">{picked.plate}</span>
            <span className="rounded-sm bg-white px-1 font-semibold">{picked.channel}</span>
            <span className="text-electric-700/80">
              {onWall.has(`${picked.plate}:${picked.channel}`) ? "already on the wall" : "assigned to the next free panel"}
            </span>
            <button
              type="button"
              onClick={() => assignPicked()}
              className="ml-auto rounded-sm border border-electric-300 bg-white px-1.5 py-px font-semibold text-electric-700 hover:bg-electric-50"
            >
              Assign to active panel
            </button>
            <button type="button" onClick={() => setPicked(null)} className="text-electric-600 hover:text-electric-800">
              clear
            </button>
          </div>
        )}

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

        <VideoStatusBar
          selectedVehicles={checked.size}
          onlineVideoCapable={onlineVideoCapable}
          activePanels={wall.activeCount}
          totalSlots={wall.layout}
          quality={wall.quality}
          playingPanels={wall.playingCount}
          assignedPanels={wall.activeCount}
          gatewayConnected={!DEMO_MODE}
        />
        </section>

        {/* ---------- Right map ---------- */}
        <VideoMap vehicles={vehicles} selectedPlate={focusedPlate} onSelect={handleMapSelect} />
      </div>

      {/* ---------- Expanded player ---------- */}
      {fullscreen && fullscreen.assignment && (
        <VideoPlayerFullscreen
          panel={fullscreen}
          channel={videoProfile(fullscreenVehicle!)?.channels.find((c) => c.id === fullscreen.assignment!.channel) ?? null}
          quality={wall.quality}
          onClose={() => wall.setFullscreenPanel(null)}
          onTogglePlay={() => wall.togglePlay(fullscreen.index)}
          onToggleMute={() => wall.toggleMute(fullscreen.index)}
          onSnapshot={() => wall.takeSnapshot(fullscreen.index)}
        />
      )}

      {/* ---------- Settings ---------- */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Video settings</DialogTitle>
            <DialogDescription>Applies to every open panel.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 px-4 py-3 text-xs text-navy-700">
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
            <p className="rounded-md border border-navy-200 bg-navy-50 px-2 py-1.5 text-[10.5px] leading-4 text-navy-600">
              No MDVR gateway is connected, so panels show simulated placeholders rather than footage. Stream URLs are
              issued per session by the backend once RTSP/HLS/WebRTC publishing is configured.
            </p>
          </div>
          <div className="flex justify-end gap-1.5 border-t border-navy-100 px-4 py-2">
            <Button variant="outline" size="sm" onClick={() => setSettingsOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSettingsApply}>
              Apply &amp; reconnect
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Focused vehicle from the map, echoed for the header area */}
      <span className="sr-only" aria-live="polite">
        {focusedVehicle ? `Focused ${focusedVehicle.plate}` : "No vehicle focused"}
      </span>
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
