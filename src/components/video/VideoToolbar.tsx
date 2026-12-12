import { Camera, Eraser, Maximize2, RefreshCw, Settings, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/utils/cn";
import { type LayoutCount, type ViewingMode } from "@/hooks/useVideoWall";
import { DEMO_MODE, QUALITY_META, type StreamQuality } from "@/data/videoStream";
import { GridLayoutDropdown } from "./GridLayoutDropdown";
import { ViewingModeSelector } from "./ViewingModeSelector";

/*
 * VIDEO TOOLBAR
 *
 * Audited down to controls that actually do something. Every button below has a
 * purpose, a tooltip, a click handler and a disabled state that explains itself.
 *
 * Retained: viewing mode, grid layout, Sub/Main stream, active panel count,
 * refresh, audio, snapshot, clear all, settings, fullscreen.
 *
 * Removed on purpose:
 *   • Microphone — no capture path exists, so a mic button could only lie.
 *   • Recording — no storage/recording service, so no REC control is shown.
 *   • Real-time / status indicator buttons — they toggled local booleans that
 *     changed nothing observable.
 *   • The duplicate "active panels" icon on the right edge — the count badge
 *     already covers it.
 */

interface Props {
  mode: ViewingMode;
  onMode: (m: ViewingMode) => void;
  layout: LayoutCount;
  onLayout: (l: LayoutCount) => void;
  quality: StreamQuality;
  onQuality: (q: StreamQuality) => void;
  activeCount: number;
  onRefresh: () => void;
  refreshing: boolean;
  audioOn: boolean;
  onAudio: () => void;
  onSnapshotAll: () => void;
  onClearAll: () => void;
  onSettings: () => void;
  onFullscreen: () => void;
}

export function VideoToolbar({
  mode,
  onMode,
  layout,
  onLayout,
  quality,
  onQuality,
  activeCount,
  onRefresh,
  refreshing,
  audioOn,
  onAudio,
  onSnapshotAll,
  onClearAll,
  onSettings,
  onFullscreen,
}: Props) {
  const videoVisible = mode !== "map";
  /* Nothing is assigned ⇒ refresh/snapshot/audio/clear have nothing to act on. */
  const hasPanels = activeCount > 0;

  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-navy-200 bg-white px-2">
      {/* ---- Viewing mode ---- */}
      <span className="mr-0.5 hidden text-[10px] font-semibold uppercase tracking-wide text-navy-500 xl:inline">View</span>
      <ViewingModeSelector mode={mode} onMode={onMode} />

      <Divider />

      {videoVisible && (
        <>
          {/* ---- Grid layout dropdown ---- */}
          <GridLayoutDropdown layout={layout} onChange={onLayout} />

          <Divider />

          {/* ---- Stream quality ---- */}
          <div className="flex rounded-md border border-navy-200 p-0.5" role="group" aria-label="Stream quality">
            {(["sub", "main"] as StreamQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onQuality(q)}
                aria-pressed={quality === q}
                title={`${QUALITY_META[q].label} — ${QUALITY_META[q].purpose} (${QUALITY_META[q].resolution}, ${QUALITY_META[q].bitrate})`}
                className={cn(
                  "h-6 rounded-sm px-2 text-[10px] font-medium transition-colors",
                  quality === q ? "bg-electric-500 text-white" : "text-navy-600 hover:bg-navy-50"
                )}
              >
                {QUALITY_META[q].short}
              </button>
            ))}
          </div>
          <span className="hidden text-[9.5px] text-navy-400 2xl:inline">
            {QUALITY_META[quality].resolution} · {QUALITY_META[quality].bitrate}
          </span>

          <Divider />

          {/* ---- Active panel count (a readout, not a button) ---- */}
          <span
            title={`${activeCount} of ${layout} panels have a camera assigned`}
            className="rounded-sm bg-navy-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-navy-700"
          >
            {activeCount}/{layout} active
          </span>

          <Divider />

          {/* ---- Actions ---- */}
          <ToolButton
            label="Refresh the streams on assigned panels"
            onClick={onRefresh}
            disabled={!hasPanels || refreshing}
          >
            <RefreshCw className={cn(refreshing && "animate-spin")} />
          </ToolButton>
          <ToolButton
            label={audioOn ? "Mute audio on all panels" : "Unmute audio on all panels"}
            onClick={onAudio}
            active={audioOn}
            disabled={!hasPanels}
          >
            {audioOn ? <Volume2 /> : <VolumeX />}
          </ToolButton>
          <ToolButton
            label="Take a snapshot of every assigned panel"
            onClick={onSnapshotAll}
            disabled={!hasPanels}
          >
            <Camera />
          </ToolButton>
          <ToolButton label="Remove every camera from the wall" onClick={onClearAll} disabled={!hasPanels}>
            <Eraser />
          </ToolButton>
        </>
      )}

      <div className="ml-auto flex items-center gap-1">
        {DEMO_MODE && (
          <span
            title="No video gateway is connected — panels show simulated placeholders"
            className="hidden rounded-sm border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-orange-700 lg:inline"
          >
            DEMO · NO STREAM SOURCE
          </span>
        )}
        <ToolButton label="Video settings" onClick={onSettings}>
          <Settings />
        </ToolButton>
        <ToolButton
          label={hasPanels ? "Open the first assigned camera full screen" : "Assign a camera to enable fullscreen"}
          onClick={onFullscreen}
          disabled={!hasPanels}
        >
          <Maximize2 />
        </ToolButton>
      </div>
    </div>
  );
}

function Divider() {
  return <span className="mx-0.5 h-4 w-px shrink-0 bg-navy-200" />;
}

function ToolButton({
  children,
  label,
  onClick,
  active,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-sm border transition-colors [&_svg]:size-3.5",
        "disabled:cursor-not-allowed disabled:border-navy-100 disabled:text-navy-300 disabled:hover:bg-transparent",
        active
          ? "border-electric-300 bg-electric-50 text-electric-700"
          : "border-navy-200 text-navy-600 hover:border-navy-300 hover:bg-navy-50"
      )}
    >
      {children}
    </button>
  );
}
