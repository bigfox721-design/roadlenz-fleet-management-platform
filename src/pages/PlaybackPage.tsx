import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Info, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/utils/cn";
import { clearActivePanels, publishActivePanels } from "@/lib/panelActivity";
import { useFleet } from "@/context/FleetContext";
import { SplitHandle } from "@/components/video/SplitHandle";
import { RecordingSearchSidebar, type SearchForm } from "@/components/playback/RecordingSearchSidebar";
import {
  PlaybackToolbar,
  type DisplayMode,
} from "@/components/playback/PlaybackToolbar";
import { CameraWall } from "@/components/playback/CameraWall";
import { PlaybackTransport } from "@/components/playback/PlaybackTransport";
import { RecordingMap } from "@/components/playback/RecordingMap";
import {
  RecordingTimeline,
  type InfoTabKey,
  type ExportRow,
} from "@/components/playback/RecordingTimeline";
import { useRecordingPlayback } from "@/hooks/useRecordingPlayback";
import type { LayoutCount } from "@/hooks/useVideoWall";
import {
  DEFAULT_WINDOW,
  deviceSerial,
  fmtClockOfDay,
  fmtDuration,
  fmtShortDate,
  fromInputs,
  queryFor,
  recordableChannels,
  sourceMeta,
  toDateInput,
  toTimeInput,
  type RecordingFile,
  type RecordingEventRow,
} from "@/data/playback";

/*
 * PLAYBACK MODULE
 *
 * Recorded-video retrieval for one vehicle over one time window. The page owns
 * the layout dimensions; `useRecordingPlayback` owns the clock. Everything below
 * the toolbar reads both, so the camera wall, transport, timelines and map can
 * never disagree about where the playhead is.
 *
 * Layout chain (fixed viewport, no page scroll):
 *
 *   [search sidebar 276px | workspace]
 *   workspace = toolbar (44)
 *             | cameras + map  (flex, split by a vertical divider)
 *             | transport      (40)
 *             | horizontal divider
 *             | timeline tabs  (percentage height, split by the divider)
 *
 * Both splits are percentages of their container, so the composition adapts to
 * the viewport, and they persist across mode and grid changes because they live
 * here rather than inside the components that switch.
 */

const DEFAULT_SPLIT = 70; // camera : map
const DEFAULT_INFO = 32; // timeline share of the region under the toolbar

export default function PlaybackPage() {
  const { vehicles, selectedPlate, selectVehicle } = useFleet();
  const [params, setParams] = useSearchParams();

  /* ---------------- selection + form ---------------- */

  const initialPlate = params.get("plate") ?? selectedPlate;

  const [form, setForm] = useState<SearchForm>(() => {
    const v = vehicles.find((x) => x.plate === initialPlate) ?? vehicles[0];
    return {
      company: v.company,
      plate: v.plate,
      source: "sd",
      fromDate: toDateInput(DEFAULT_WINDOW.fromMs),
      fromTime: toTimeInput(DEFAULT_WINDOW.fromMs),
      toDate: toDateInput(DEFAULT_WINDOW.toMs),
      toTime: toTimeInput(DEFAULT_WINDOW.toMs),
    };
  });

  const vehicle = vehicles.find((v) => v.plate === form.plate) ?? vehicles[0];

  /* Keep the URL in step so a search can be shared or reloaded. */
  useEffect(() => {
    if (params.get("plate") !== form.plate) {
      const next = new URLSearchParams(params);
      next.set("plate", form.plate);
      setParams(next, { replace: true });
    }
  }, [form.plate, params, setParams]);

  /* ---------------- playback engine ---------------- */

  const pb = useRecordingPlayback(null);
  const [searched, setSearched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const runSearch = useCallback(() => {
    const fromMs = fromInputs(form.fromDate, form.fromTime);
    const toMs = fromInputs(form.toDate, form.toTime);
    if (!(fromMs < toMs)) {
      setFormError("The end of the window must be after its start.");
      return;
    }
    setFormError(null);
    setSearched(true);
    selectVehicle(form.plate);
    void pb.search(queryFor(vehicle, form.source, { fromMs, toMs }));
  }, [form, pb.search, selectVehicle, vehicle]);

  /*
   * First search runs automatically so the module is never a blank shell.
   * Defer it one task: React StrictMode deliberately replays effects in dev,
   * and an immediate request would be aborted by the playback hook's cleanup
   * during that replay, leaving the page stuck in "Searching…" forever.
   */
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current || !vehicle) return;
    const timer = window.setTimeout(() => {
      booted.current = true;
      runSearch();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [runSearch, vehicle]);

  /* ---------------- workspace layout ---------------- */

  const [mode, setMode] = useState<DisplayMode>("both");
  const [layout, setLayout] = useState<LayoutCount>(4);
  const [splitPct, setSplitPct] = useState(DEFAULT_SPLIT);
  const [infoPct, setInfoPct] = useState(DEFAULT_INFO);
  const [sidebarWidth, setSidebarWidth] = useState(() => typeof window !== "undefined" && window.innerWidth < 768 ? 220 : 280);
  const [tab, setTab] = useState<InfoTabKey>("time");
  const [resetPanelKey, setResetPanelKey] = useState(0);
  const [mutedAll, setMutedAll] = useState(true);
  const [mutedChannels, setMutedChannels] = useState<Set<string>>(new Set());
  const [fullscreenChannel, setFullscreenChannel] = useState<string | null>(null);
  const [workspaceFullscreen, setWorkspaceFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [follow, setFollow] = useState(false);
  const [exports, setExports] = useState<ExportRow[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const splitAreaRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);

  const showCameras = mode !== "map";
  const showMap = mode !== "video";

  /* ---------------- channels available for this search ---------------- */

  const channelIds = useMemo(() => recordableChannels(vehicle), [vehicle]);
  const channels = useMemo(
    () =>
      (pb.index?.channels ?? []).map((channel) => ({
        ...channel,
        label:
          ({ CH1: "Front", CH2: "Rear", CH3: "Driver Cabin", CH4: "Cargo" } as Record<string, string>)[channel.id] ??
          channel.label,
      })),
    [pb.index]
  );

  /* Keep the global fleet footer in sync with the playback wall. */
  useEffect(() => {
    publishActivePanels(mode === "map" ? 0 : Math.min(layout, channelIds.length));
  }, [mode, layout, channelIds.length]);
  useEffect(() => () => clearActivePanels(), []);

  /* ---------------- transport display values ---------------- */

  const session = pb.index && !pb.index.empty ? pb.index.session : null;
  const cursorMs = pb.cursorMs;
  const position = session ? fmtClockOfDay(cursorMs) : "--:--:--";
  const duration = session ? fmtDuration(pb.index!.durationMs) : "--:--:--";
  const absolute = session ? `${fmtShortDate(cursorMs)} ${fmtClockOfDay(cursorMs)}` : "No recording loaded";

  /* ---------------- actions ---------------- */

  const toggleChannelMute = useCallback(
    (channel: string) => {
      setMutedChannels((prev) => {
        const next = new Set(prev);
        if (next.has(channel)) next.delete(channel);
        else next.add(channel);
        return next;
      });
    },
    []
  );

  const handleMuteAll = useCallback(() => {
    setMutedAll((m) => !m);
    setMutedChannels(new Set());
  }, []);

  const pushExport = useCallback(
    (channelsToExport: string[], startMs: number, endMs: number, reason?: string) => {
      setExports((prev) => {
        const row: ExportRow = {
          id: `${Date.now()}-${prev.length}`,
          plate: vehicle.plate,
          channels: channelsToExport as never,
          startMs,
          endMs,
          /* No export service exists, so a queued clip stops at 0% and says why
             rather than animating to a fake 100%. */
          progress: 0,
          status: reason ? "blocked" : "queued",
          reason:
            reason ??
            "Export requires the recording service (POST /api/v1/exports). Nothing is produced until it is connected.",
        };
        return [row, ...prev].slice(0, 20);
      });
      setTab("exports");
      setNotice(
        "Clip queued in Exports. No export service is connected, so no file is produced."
      );
    },
    [vehicle.plate]
  );

  const downloadSelected = useCallback(() => {
    const chans = pb.activeChannel ? [pb.activeChannel] : channelIds.slice(0, 1);
    const start = session?.startMs ?? 0;
    const end = session?.endMs ?? 0;
    pushExport(chans, start, end);
  }, [pb.activeChannel, channelIds, session, pushExport]);

  const handleFileDownload = useCallback(
    (f: RecordingFile) => pushExport([f.channel], f.startMs, f.endMs),
    [pushExport]
  );

  const playFile = useCallback(
    (f: RecordingFile) => {
      pb.setActiveChannel(f.channel);
      pb.seek(f.startMs);
      pb.play();
    },
    [pb]
  );

  const playEvent = useCallback(
    (e: RecordingEventRow) => {
      pb.setActiveChannel(e.channel);
      pb.seek(e.t);
      pb.play();
    },
    [pb]
  );

  const resetSizes = useCallback(() => {
    setSplitPct(DEFAULT_SPLIT);
    setInfoPct(DEFAULT_INFO);
    setResetPanelKey((k) => k + 1);
    setNotice("Layout reset: dividers, panel sizes and the timeline height are back to default.");
  }, []);

  const dragSplit = useCallback((clientX: number) => {
    const box = splitAreaRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const pct = ((clientX - box.left) / box.width) * 100;
    setSplitPct(Math.min(86, Math.max(38, pct)));
  }, []);

  const dragInfo = useCallback((clientY: number) => {
    const box = columnRef.current?.getBoundingClientRect();
    if (!box || box.height <= 0) return;
    const fromBottom = ((box.bottom - clientY) / box.height) * 100;
    setInfoPct(Math.min(55, Math.max(18, fromBottom)));
  }, []);

  const canInteract = !!session;

  /* ---------------- render ---------------- */

  return (
    <div
      className={cn(
        "relative flex h-full min-h-0 w-full overflow-hidden bg-page",
        workspaceFullscreen && "fixed inset-0 z-[1500] h-[100dvh]"
      )}
    >
      {/* ================= Search sidebar ================= */}
      {!workspaceFullscreen && (
        <RecordingSearchSidebar
          vehicles={vehicles}
          form={form}
          onChange={(next) => {
            setForm(next);
            setFormError(null);
          }}
          onSearch={runSearch}
          searching={pb.status === "loading"}
          searched={searched}
          error={formError ?? pb.error}
          width={sidebarWidth}
        />
      )}
      {!workspaceFullscreen && (
        <SplitHandle
          orientation="vertical"
          label="Resize recording search sidebar"
          onDrag={(clientX) => {
            const left = document.querySelector('aside[aria-label="Recording search"]')?.getBoundingClientRect().left ?? 0;
            setSidebarWidth(Math.min(380, Math.max(240, clientX - left)));
          }}
          onNudge={(delta) => setSidebarWidth((w) => Math.min(380, Math.max(240, w + delta)))}
          valueNow={sidebarWidth}
          valueMin={240}
          valueMax={380}
        />
      )}

      {/* ================= Workspace ================= */}
      <section className="flex min-w-0 flex-1 flex-col">
        <PlaybackToolbar
          mode={mode}
          onMode={setMode}
          layout={layout}
          onLayout={setLayout}
          mutedAll={mutedAll}
          onMuteAll={handleMuteAll}
          onRefresh={runSearch}
          refreshing={pb.status === "loading"}
          canRefresh={!!vehicle}
          onSnapshot={() => setNotice("Still captured to the local session only — no capture API is connected.")}
          onDownload={downloadSelected}
          canDownload={canInteract}
          onResetSizes={resetSizes}
          canResetSizes={true}
          onSettings={() => setSettingsOpen(true)}
          onFullscreen={() => setWorkspaceFullscreen((f) => !f)}
        />

        {/* Measured column: cameras/map, transport, then the timeline. */}
        <div ref={columnRef} className="flex min-h-0 flex-1 flex-col">
          {/* ---- Cameras + map ---- */}
          <div
            ref={splitAreaRef}
            className="relative flex min-h-0 min-w-0"
            style={{ flex: `1 1 ${100 - infoPct}%` }}
          >
            {showCameras && (
              <div
                className="flex min-w-0 flex-col p-1.5"
                style={showMap ? { width: `${splitPct}%`, flex: "0 0 auto" } : { flex: "1 1 0%" }}
              >
                <CameraWall
                  plate={vehicle.plate}
                  layout={layout}
                  channels={channels}
                  channelIds={channelIds}
                  index={pb.index}
                  status={pb.status}
                  cursorMs={cursorMs}
                  timestamp={position}
                  activeChannel={pb.activeChannel}
                  mutedChannels={mutedAll ? new Set(channelIds) : mutedChannels}
                  fullscreenChannel={fullscreenChannel as never}
                  onActivate={(c) => pb.setActiveChannel(c)}
                  onToggleMute={toggleChannelMute}
                  onFullscreen={(c) => setFullscreenChannel(c)}
                  resetKey={resetPanelKey}
                />
              </div>
            )}

            {showCameras && showMap && (
              <SplitHandle
                orientation="vertical"
                label="Resize the camera wall and the map"
                onDrag={dragSplit}
                onNudge={(d) => {
                  const w = splitAreaRef.current?.getBoundingClientRect().width ?? 0;
                  if (w > 0) setSplitPct((p) => Math.min(86, Math.max(38, p + (d / w) * 100)));
                }}
                valueNow={Math.round(splitPct)}
                valueMin={38}
                valueMax={86}
              />
            )}

            {showMap && (
              <div className="relative flex min-w-0 flex-1">
                <RecordingMap
                  vehicle={vehicle}
                  session={session}
                  cursorMs={cursorMs}
                  follow={follow}
                  hasIndex={!!pb.index}
                />
                {/* Map-only convenience: follow toggle */}
                {mode === "map" && (
                  <button
                    type="button"
                    onClick={() => setFollow((f) => !f)}
                    aria-pressed={follow}
                    className={cn(
                      "absolute right-2 top-2 z-[600] rounded-md border px-2 py-1 text-[10px] font-semibold shadow-sm",
                      follow
                        ? "border-electric-300 bg-electric-50 text-electric-700"
                        : "border-navy-200 bg-white text-navy-700 hover:bg-navy-50"
                    )}
                    title="Keep the map centred on the playhead while playback runs"
                  >
                    {follow ? "Following playhead" : "Follow playhead"}
                  </button>
                )}
              </div>
            )}

            {/* Grid is not applicable in map-only mode; still show the channel
                summary so the operator knows what the device has. */}
            {mode === "map" && (
              <span className="pointer-events-none absolute bottom-2 right-2 z-[600] rounded-sm bg-white/90 px-1.5 py-0.5 text-[9.5px] font-medium text-navy-600">
                {channelIds.length} channels on this device
              </span>
            )}
          </div>

          {/* ---- Transport ---- */}
          <PlaybackTransport
            playing={pb.playing}
            onToggle={pb.toggle}
            onStop={pb.stop}
            onPrev={() => pb.stepSegment(-1)}
            onNext={() => pb.stepSegment(1)}
            canStep={pb.activeSegments.length > 1}
            rate={pb.rate}
            onRate={pb.setRate}
            muted={mutedAll}
            onMute={handleMuteAll}
            progress={pb.progress}
            onScrub={pb.seekFraction}
            onScrubStart={() => {
              pb.setScrubbing(true);
              pb.pause();
            }}
            onScrubEnd={() => pb.setScrubbing(false)}
            position={position}
            duration={duration}
            absolute={absolute}
            disabled={!canInteract}
            onFullscreen={() => setWorkspaceFullscreen((f) => !f)}
            fullscreen={workspaceFullscreen}
          />

          {/* ---- Timeline split ---- */}
          <SplitHandle
            orientation="horizontal"
            label="Resize the camera workspace and the recording timeline"
            onDrag={dragInfo}
            onNudge={(d) => {
              const h = columnRef.current?.getBoundingClientRect().height ?? 0;
              if (h > 0) setInfoPct((p) => Math.min(55, Math.max(18, p - (d / h) * 100)));
            }}
            valueNow={Math.round(infoPct)}
            valueMin={18}
            valueMax={55}
          />

          {/* ---- Lower information panel ---- */}
          <div className="flex min-h-0 flex-col border-t border-navy-200" style={{ flex: `0 0 ${infoPct}%` }}>
            <RecordingTimeline
              tab={tab}
              onTab={setTab}
              index={pb.index}
              status={pb.status}
              channels={channels}
              cursorMs={cursorMs}
              activeChannel={pb.activeChannel}
              onSeek={(ms) => pb.seek(ms)}
              onSelectChannel={(c) => pb.setActiveChannel(c)}
              onPlayFile={playFile}
              onPlayEvent={playEvent}
              exports={exports}
              onDownloadFile={handleFileDownload}
            />
          </div>
        </div>
      </section>

      {/* ================= Settings ================= */}
      {settingsOpen && (
        <div className="absolute inset-0 z-[1400] flex items-center justify-center bg-navy-950/40 p-6">
          <div className="w-[380px] rounded-lg border border-navy-200 bg-white shadow-xl" role="dialog" aria-label="Playback settings">
            <div className="flex items-center gap-2 border-b border-navy-200 px-3 py-2">
              <Info className="size-4 text-electric-600" />
              <h3 className="text-[12.5px] font-semibold text-navy-900">Playback settings</h3>
            </div>
            <div className="space-y-2 px-3 py-2.5 text-[11px]">
              <SettingRow label="Vehicle" value={`${vehicle.plate} · ${vehicle.company}`} />
              <SettingRow label="MDVR serial" value={deviceSerial(vehicle)} />
              <SettingRow label="Recording source" value={sourceMeta(form.source).label} />
              <SettingRow label="Channels" value={channelIds.join(", ")} />
              <SettingRow
                label="Search window"
                value={`${form.fromDate} ${form.fromTime} → ${form.toDate} ${form.toTime}`}
              />
              <SettingRow
                label="Index"
                value={pb.index ? (pb.index.simulated ? "Demonstration index (simulated)" : "Live device index") : "Not loaded"}
              />
              <label className="flex cursor-pointer items-center gap-2 rounded-sm border border-navy-200 px-2 py-1.5">
                <input
                  type="checkbox"
                  checked={follow}
                  onChange={(e) => setFollow(e.target.checked)}
                  className="size-3 accent-electric-500"
                />
                <span className="text-navy-800">Keep the map following the playhead</span>
              </label>
              <p className="rounded-sm border border-orange-200 bg-orange-50 px-2 py-1.5 text-[10px] leading-4 text-orange-700">
                No MDVR gateway is connected. Recording indices are generated from the vehicle's device
                profile and are labelled as demonstration data throughout this module.
              </p>
            </div>
            <div className="flex justify-end border-t border-navy-200 px-3 py-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="h-7 rounded-md border border-navy-200 px-3 text-[11.5px] font-medium text-navy-700 hover:bg-navy-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= Toast ================= */}
      {notice && (
        <div
          data-export-notice
          className="absolute bottom-2 left-1/2 z-[1300] -translate-x-1/2 rounded-md border border-navy-700 bg-navy-900 px-3 py-1.5 text-[11px] text-white shadow-lg"
          role="status"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-2 text-navy-300 hover:text-white"
            aria-label="Dismiss notice"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

/** Fullscreen toggle kept outside for the panel-free map mode. */
export function PlaybackFullscreenIcon({ active }: { active: boolean }) {
  return active ? <Minimize2 /> : <Maximize2 />;
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-[104px] shrink-0 text-navy-500">{label}</span>
      <span className="min-w-0 flex-1 break-words font-medium text-navy-800">{value}</span>
    </div>
  );
}
