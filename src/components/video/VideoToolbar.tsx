import { Camera, Eraser, Maximize2, RefreshCw, Settings, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/utils/cn";
import { type LayoutCount, type ViewingMode } from "@/hooks/useVideoWall";
import { DEMO_MODE, QUALITY_META, type StreamQuality } from "@/data/videoStream";
import { GridLayoutDropdown } from "./GridLayoutDropdown";
import { ViewingModeSelector } from "./ViewingModeSelector";

/*
 * VIDEO TOOLBAR
 *
 * Laid out like the reference console: display-mode buttons, then the grid
 * dropdown, then the SUB/MAIN stream pill, then a right-aligned utility cluster
 * (refresh · audio · snapshot · clear panels · settings · fullscreen) followed by
 * the destructive Clear All in red.
 *
 * Every control has a tooltip, a handler and an honest disabled state. Nothing
 * decorative: microphone, recording and the old status toggles are gone because
 * no capture/storage service exists to back them.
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
  /** Bin icon — empties the video wall only. */
  onClearPanels: () => void;
  /** Red button — empties the wall AND clears the vehicle selection. */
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
  onClearPanels,
  onClearAll,
  onSettings,
  onFullscreen,
}: Props) {
  const videoVisible = mode !== "map";
  const hasPanels = activeCount > 0;

  return (
    <div className="flex h-[46px] shrink-0 items-center gap-3 border-b border-navy-200 bg-white px-3">
      {/* ---- Display mode ---- */}
      <ViewingModeSelector mode={mode} onMode={onMode} />

      {/* ---- Grid layout ---- */}
      {videoVisible && (
        <>
          <GridLayoutDropdown layout={layout} onChange={onLayout} />

          {/* ---- Stream selector ---- */}
          <div className="flex overflow-hidden rounded-md border border-navy-200" role="group" aria-label="Stream quality">
            {(["sub", "main"] as StreamQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onQuality(q)}
                aria-pressed={quality === q}
                title={`${QUALITY_META[q].label} — ${QUALITY_META[q].purpose} (${QUALITY_META[q].resolution}, ${QUALITY_META[q].bitrate})`}
                className={cn(
                  "h-8 px-4 text-[12px] font-bold tracking-wide transition-colors",
                  quality === q
                    ? "bg-electric-500 text-white"
                    : "bg-white text-navy-700 hover:bg-navy-50"
                )}
              >
                {QUALITY_META[q].short}
              </button>
            ))}
          </div>

          {/* Panel count sits between the stream pill and the utilities, as a readout. */}
          <span
            title={`${activeCount} of ${layout} panels have a camera assigned`}
            className="rounded-sm bg-navy-100 px-2 py-1 text-[10.5px] font-semibold tabular-nums text-navy-700"
          >
            {activeCount}/{layout} active
          </span>
        </>
      )}

      {/* ---- Utility cluster ---- */}
      <div className="ml-auto flex items-center gap-1.5">
        {DEMO_MODE && (
          <span
            title="No video gateway is connected — panels show simulated placeholders"
            className="mr-1 hidden rounded-sm border border-orange-300 bg-orange-50 px-2 py-1 text-[9px] font-bold tracking-wide text-orange-700 xl:inline"
          >
            DEMO · NO STREAM SOURCE
          </span>
        )}

        {videoVisible && (
          <>
            <ToolButton label="Refresh the streams on assigned panels" onClick={onRefresh} disabled={!hasPanels || refreshing}>
              <RefreshCw className={cn(refreshing && "animate-spin")} />
            </ToolButton>
            <ToolButton
              label={audioOn ? "Mute audio on all panels" : "Unmute audio on all panels"}
              onClick={onAudio}
              active={!audioOn}
              disabled={!hasPanels}
            >
              {audioOn ? <Volume2 /> : <VolumeX />}
            </ToolButton>
            <ToolButton label="Take a snapshot of every assigned panel" onClick={onSnapshotAll} disabled={!hasPanels}>
              <Camera />
            </ToolButton>
            <ToolButton label="Clear panels — remove every camera from the wall" onClick={onClearPanels} disabled={!hasPanels}>
              {/* Trash-style clear, matching the reference's bin icon */}
              <TrashIcon />
            </ToolButton>
          </>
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

        {videoVisible && (
          <button
            type="button"
            onClick={onClearAll}
            disabled={!hasPanels}
            title="Clear everything — remove every camera and clear the vehicle selection"
            className="ml-1 flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 text-[12px] font-semibold text-red-600 transition-colors hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:border-navy-200 disabled:bg-white disabled:text-navy-300 [&_svg]:size-4"
          >
            <Eraser />
            Clear All
          </button>
        )}
      </div>
    </div>
  );
}

/** Bin glyph used by the reference for "clear panels". */
function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
      <path d="M10 11v5M14 11v5" />
    </svg>
  );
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
        "flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors [&_svg]:size-4",
        "disabled:cursor-not-allowed disabled:border-navy-100 disabled:text-navy-300 disabled:hover:bg-transparent",
        active
          ? "border-red-200 bg-red-50 text-red-600"
          : "border-navy-200 bg-white text-navy-600 hover:border-navy-300 hover:bg-navy-50"
      )}
    >
      {children}
    </button>
  );
}
