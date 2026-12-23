import { useEffect, useRef, useState } from "react";
import { Camera, Eraser, Maximize2, Minimize2, MoreHorizontal, RefreshCw, RotateCcw, Settings, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/utils/cn";
import { type LayoutCount, type ViewingMode } from "@/hooks/useVideoWall";
import { DEMO_MODE, QUALITY_META, type StreamQuality } from "@/data/videoStream";
import { GridLayoutDropdown } from "./GridLayoutDropdown";
import { ViewingModeSelector } from "./ViewingModeSelector";

/*
 * VIDEO TOOLBAR
 *
 * One clean row in four visually separated groups:
 *
 *   mode      Camera | Camera + Map | Map
 *   layout    1 / 4 / 6 / 9 / 16 dropdown
 *   stream    SUB | MAIN
 *   utilities refresh · audio · snapshot · settings · fullscreen · clear all
 *
 * Secondary and destructive actions collapse into an overflow menu below 1280px
 * so the primary controls never wrap or clip.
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
  onClearPanels: () => void;
  onClearAll: () => void;
  onSettings: () => void;
  onFullscreen: () => void;
  fullscreen?: boolean;
  onResetLayout: () => void;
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
  fullscreen = false,
  onResetLayout,
}: Props) {
  const videoVisible = mode !== "map";
  const hasPanels = activeCount > 0;

  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-navy-200 bg-white px-2.5">
      {/* ---- Group 1: display mode ---- */}
      <ViewingModeSelector mode={mode} onMode={onMode} />

      {videoVisible && (
        <>
          <Divider />

          {/* ---- Group 2: camera layout ---- */}
          <GridLayoutDropdown layout={layout} onChange={onLayout} />

          <Divider />

          {/* ---- Group 3: stream ---- */}
          <div className="flex overflow-hidden rounded-md border border-navy-200" role="group" aria-label="Stream quality">
            {(["sub", "main"] as StreamQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onQuality(q)}
                aria-pressed={quality === q}
                title={`${QUALITY_META[q].label} — ${QUALITY_META[q].purpose} (${QUALITY_META[q].resolution}, ${QUALITY_META[q].bitrate})`}
                className={cn(
                  "h-7 px-3 text-xs font-semibold tracking-wide transition-colors",
                  quality === q ? "bg-electric-500 text-white" : "bg-white text-navy-700 hover:bg-navy-50"
                )}
              >
                {QUALITY_META[q].short}
              </button>
            ))}
          </div>

          <span
            title={`${activeCount} of ${layout} panels have a camera assigned`}
            className="ml-1 hidden shrink-0 rounded-sm bg-navy-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-navy-700 sm:inline"
          >
            {activeCount}/{layout}
          </span>
        </>
      )}

      {/* ---- Group 4: utilities ---- */}
      <div className="ml-auto flex items-center gap-1">
        {DEMO_MODE && (
          <span
            title="No video gateway is connected — panels show simulated placeholders"
            className="mr-1 hidden rounded-sm border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-xs font-bold tracking-wide text-orange-700 2xl:inline"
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
              className="hidden sm:flex"
            >
              {audioOn ? <Volume2 /> : <VolumeX />}
            </ToolButton>
            <ToolButton label="Take a snapshot of every assigned panel" onClick={onSnapshotAll} disabled={!hasPanels}>
              <Camera />
            </ToolButton>
            <ToolButton label="Reset the panel dividers to their default sizes" onClick={onResetLayout}>
              <RotateCcw />
            </ToolButton>
          </>
        )}

        <ToolButton label="Video settings" onClick={onSettings}>
          <Settings />
        </ToolButton>
        <ToolButton
          label={fullscreen ? "Exit camera workspace fullscreen" : "Expand camera workspace"}
          onClick={onFullscreen}
          disabled={!videoVisible}
          className="hidden md:flex"
        >
          {fullscreen ? <Minimize2 /> : <Maximize2 />}
        </ToolButton>

        {videoVisible && (
          <button
            type="button"
            onClick={onClearAll}
            disabled={!hasPanels}
            title="Clear All — remove every camera and clear the vehicle selection"
            className="ml-1 flex h-7 items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 text-xs font-semibold text-red-600 transition-colors hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:border-navy-200 disabled:bg-white disabled:text-navy-300 [&_svg]:size-3.5"
          >
            <Eraser />
            <span className="hidden lg:inline">Clear All</span>
          </button>
        )}

        {/* Overflow for narrow viewports */}
        <OverflowMenu
          disabled={!hasPanels}
          fullscreenDisabled={!videoVisible}
          audioOn={audioOn}
          onAudio={onAudio}
          onFullscreen={onFullscreen}
          onClearPanels={onClearPanels}
          onRefresh={onRefresh}
          onSnapshotAll={onSnapshotAll}
        />
      </div>
    </div>
  );
}

function OverflowMenu({
  disabled,
  fullscreenDisabled,
  audioOn,
  onAudio,
  onFullscreen,
  onClearPanels,
  onRefresh,
  onSnapshotAll,
}: {
  disabled: boolean;
  fullscreenDisabled: boolean;
  audioOn: boolean;
  onAudio: () => void;
  onFullscreen: () => void;
  onClearPanels: () => void;
  onRefresh: () => void;
  onSnapshotAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const items = [
    { label: "Refresh streams", run: onRefresh, disabled },
    { label: audioOn ? "Mute all audio" : "Unmute all audio", run: onAudio, disabled },
    { label: "Snapshot all panels", run: onSnapshotAll, disabled },
    { label: "Expand camera workspace", run: onFullscreen, disabled: fullscreenDisabled },
    { label: "Clear panels", run: onClearPanels, disabled, danger: true },
  ];

  return (
    <div ref={ref} className="relative 2xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="More camera actions"
        aria-expanded={open}
        title="More camera actions"
        className="flex size-7 items-center justify-center rounded-md border border-navy-200 text-navy-600 hover:bg-navy-50 [&_svg]:size-3.5"
      >
        <MoreHorizontal />
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-[1200] w-[184px] overflow-hidden rounded-md border border-navy-200 bg-white py-1 shadow-lg">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              disabled={it.disabled}
              onClick={() => {
                it.run();
                setOpen(false);
              }}
              className={cn(
                "block w-full px-2.5 py-1.5 text-left text-xs disabled:cursor-not-allowed disabled:text-navy-300",
                it.danger ? "text-red-600 hover:bg-red-50" : "text-navy-700 hover:bg-navy-50"
              )}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Divider() {
  return <span className="mx-0.5 h-5 w-px shrink-0 bg-navy-200" />;
}

function ToolButton({
  children,
  label,
  onClick,
  active,
  disabled,
  className,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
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
        "flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors [&_svg]:size-3.5",
        "disabled:cursor-not-allowed disabled:border-navy-100 disabled:text-navy-300 disabled:hover:bg-transparent",
        active
          ? "border-red-200 bg-red-50 text-red-600"
          : "border-navy-200 bg-white text-navy-600 hover:border-navy-300 hover:bg-navy-50",
        className
      )}
    >
      {children}
    </button>
  );
}
