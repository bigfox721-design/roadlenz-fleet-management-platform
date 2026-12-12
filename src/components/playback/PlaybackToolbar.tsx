import { useRef, useState, useEffect } from "react";
import {
  Camera,
  ChevronDown,
  Download,
  Film,
  Grid2x2,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  MoreHorizontal,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { type LayoutCount } from "@/hooks/useVideoWall";

/*
 * PLAYBACK WORKSPACE TOOLBAR
 *
 * Four separated groups in one 44px row, matching the Video Monitor console:
 *
 *   display   Video Only | Camera + Map | Map Only
 *   grid      1 / 4 / 6 / 9 / 16 camera dropdown
 *   (spacer)
 *   actions   refresh · mute all · snapshot · download · reset sizes · settings · fullscreen
 *
 * Below 1400px the secondary actions fold into an overflow menu so the row can
 * never wrap or clip.
 */

export type DisplayMode = "video" | "both" | "map";

export const DISPLAY_MODES: { key: DisplayMode; label: string; icon: typeof Camera }[] = [
  { key: "video", label: "Video Only", icon: Film },
  { key: "both", label: "Camera + Map", icon: LayoutGrid },
  { key: "map", label: "Map Only", icon: MapIcon },
];

export const GRID_OPTIONS: { value: LayoutCount; label: string }[] = [
  { value: 1, label: "1 Camera (1 × 1)" },
  { value: 4, label: "4 Cameras (2 × 2)" },
  { value: 6, label: "6 Cameras (3 × 2)" },
  { value: 9, label: "9 Cameras (3 × 3)" },
  { value: 16, label: "16 Cameras (4 × 4)" },
];

interface Props {
  mode: DisplayMode;
  onMode: (m: DisplayMode) => void;
  layout: LayoutCount;
  onLayout: (l: LayoutCount) => void;
  mutedAll: boolean;
  onMuteAll: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  canRefresh: boolean;
  onSnapshot: () => void;
  onDownload: () => void;
  canDownload: boolean;
  onResetSizes: () => void;
  canResetSizes: boolean;
  onSettings: () => void;
  onFullscreen: () => void;
}

export function PlaybackToolbar({
  mode,
  onMode,
  layout,
  onLayout,
  mutedAll,
  onMuteAll,
  onRefresh,
  refreshing,
  canRefresh,
  onSnapshot,
  onDownload,
  canDownload,
  onResetSizes,
  canResetSizes,
  onSettings,
  onFullscreen,
}: Props) {
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-navy-200 bg-white px-2.5">
      {/* ---- Display mode ---- */}
      <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Playback display mode">
        {DISPLAY_MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => onMode(m.key)}
              aria-pressed={active}
              aria-label={m.label}
              title={`${m.label} — ${
                m.key === "video" ? "cameras fill the workspace" : m.key === "both" ? "cameras and map side by side" : "map fills the workspace"
              }`}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11.5px] font-semibold transition-colors [&_svg]:size-3.5",
                active
                  ? "border-electric-500 bg-electric-500 text-white"
                  : "border-navy-200 bg-white text-navy-700 hover:border-navy-300 hover:bg-navy-50"
              )}
            >
              <Icon />
              <span className="hidden lg:inline">{m.label}</span>
            </button>
          );
        })}
      </div>

      <Divider />

      {/* ---- Grid layout ---- */}
      <GridDropdown layout={layout} onChange={onLayout} disabled={mode === "map"} />
      <span
        className="ml-1 inline-flex h-6 shrink-0 items-center gap-1 rounded-sm border border-amber-200 bg-amber-50 px-1.5 text-[9px] font-bold tracking-wide text-amber-800"
        title="Recording indexes are simulated; no MDVR recording service is connected."
      >
        <span className="size-1.5 rounded-full bg-amber-500" /> DEMO MODE
      </span>

      <div className="ml-auto flex items-center gap-1">
        <ToolButton label="Reload the recording index" onClick={onRefresh} disabled={!canRefresh}>
          <RotateCcw className={cn(refreshing && "animate-spin")} />
        </ToolButton>
        <ToolButton
          label={mutedAll ? "Unmute all camera channels" : "Mute all camera channels"}
          onClick={onMuteAll}
          active={mutedAll}
          disabled={mode === "map"}
        >
          {mutedAll ? <VolumeX /> : <Volume2 />}
        </ToolButton>
        <ToolButton label="Capture a still of the current frame" onClick={onSnapshot} disabled={!canDownload}>
          <Camera />
        </ToolButton>
        <ToolButton label="Download the recording files for this window" onClick={onDownload} disabled={!canDownload}>
          <Download />
        </ToolButton>
        <ToolButton
          label="Reset all panel sizes to equal"
          onClick={onResetSizes}
          disabled={!canResetSizes}
          className="hidden xl:flex"
        >
          <Grid2x2 />
        </ToolButton>
        <ToolButton label="Playback settings" onClick={onSettings}>
          <Settings />
        </ToolButton>
        <ToolButton label="Open the camera workspace fullscreen" onClick={onFullscreen} disabled={mode === "map"}>
          <Maximize2 />
        </ToolButton>

        <OverflowMenu
          onRefresh={onRefresh}
          onResetSizes={onResetSizes}
          onMuteAll={onMuteAll}
          onSettings={onSettings}
          canRefresh={canRefresh}
          canResetSizes={canResetSizes}
          mutedAll={mutedAll}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function GridDropdown({
  layout,
  onChange,
  disabled,
}: {
  layout: LayoutCount;
  onChange: (l: LayoutCount) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = GRID_OPTIONS.find((o) => o.value === layout)!;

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

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-label="Camera grid layout"
        aria-expanded={open}
        title={disabled ? "Switch to a camera mode to choose a grid" : "Choose how many cameras to show"}
        className="flex h-8 items-center gap-1.5 rounded-md border border-navy-200 bg-white px-2.5 text-[11.5px] font-semibold text-navy-800 hover:border-navy-300 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <LayoutGrid className="size-3.5 text-navy-500" />
        {current.label}
        <ChevronDown className="size-3 text-navy-400" />
      </button>

      {open && (
        <div className="absolute left-0 top-9 z-[900] w-[188px] overflow-hidden rounded-md border border-navy-200 bg-white py-1 shadow-lg">
          {GRID_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              aria-pressed={o.value === layout}
              className={cn(
                "block w-full px-2.5 py-1.5 text-left text-[11.5px]",
                o.value === layout
                  ? "bg-electric-50 font-semibold text-electric-700"
                  : "text-navy-700 hover:bg-navy-50"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OverflowMenu({
  onRefresh,
  onResetSizes,
  onMuteAll,
  onSettings,
  canRefresh,
  canResetSizes,
  mutedAll,
}: {
  onRefresh: () => void;
  onResetSizes: () => void;
  onMuteAll: () => void;
  onSettings: () => void;
  canRefresh: boolean;
  canResetSizes: boolean;
  mutedAll: boolean;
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
    { label: "Reload recording index", run: onRefresh, disabled: !canRefresh },
    { label: mutedAll ? "Unmute all channels" : "Mute all channels", run: onMuteAll, disabled: false },
    { label: "Reset panel sizes", run: onResetSizes, disabled: !canResetSizes },
    { label: "Playback settings", run: onSettings, disabled: false },
  ];

  return (
    <div ref={ref} className="relative xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="More playback actions"
        aria-expanded={open}
        title="More playback actions"
        className="flex size-7 items-center justify-center rounded-md border border-navy-200 text-navy-600 hover:bg-navy-50 [&_svg]:size-3.5"
      >
        <MoreHorizontal />
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-[1200] w-[184px] rounded-md border border-navy-200 bg-white py-1 shadow-lg">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              disabled={it.disabled}
              onClick={() => {
                it.run();
                setOpen(false);
              }}
              className="block w-full px-2.5 py-1.5 text-left text-[11.5px] text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:text-navy-300"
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
          ? "border-electric-300 bg-electric-50 text-electric-700"
          : "border-navy-200 bg-white text-navy-600 hover:border-navy-300 hover:bg-navy-50",
        className
      )}
    >
      {children}
    </button>
  );
}
