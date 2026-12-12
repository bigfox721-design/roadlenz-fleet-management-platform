import { Maximize2, Minimize2, Volume2, VolumeX, Video, WifiOff, Loader2, AlertTriangle } from "lucide-react";
import { cn } from "@/utils/cn";
import type { RecordingChannel, RecordingIndex } from "@/data/playback";

/*
 * ONE RECORDED CAMERA PANEL
 *
 * Renders the honest state of a channel at the current playhead:
 *
 *   no-recording   the channel has no material in this window
 *   gap            this channel has a recording gap under the playhead
 *   loading        the index is still being fetched
 *   frame          material exists — an explicit placeholder raster is shown
 *
 * There is deliberately no <video> element: no recording URL exists in this
 * deployment. The frame state is a labelled stand-in, never a stock clip passed
 * off as footage. When a real playback URL is available, only the `frame` branch
 * below changes.
 */

export type PanelState = "frame" | "gap" | "unavailable" | "loading" | "empty-search";

interface Props {
  plate: string;
  channel: RecordingChannel | null;
  channelId: string | null;
  state: PanelState;
  /** True when this panel is the selected one (drives transport + highlight). */
  active: boolean;
  /** Compact rendering for the 9/16-up grids. */
  dense: boolean;
  muted: boolean;
  /** Displayed timestamp for this frame, pre-formatted by the wall. */
  timestamp: string;
  onActivate: () => void;
  onToggleMute: () => void;
  onFullscreen: () => void;
  fullscreen: boolean;
}

export function RecordingCameraPanel({
  plate,
  channel,
  channelId,
  state,
  active,
  dense,
  muted,
  timestamp,
  onActivate,
  onToggleMute,
  onFullscreen,
  fullscreen,
}: Props) {
  const hasChannel = !!channel;

  return (
    <div
      onMouseDown={onActivate}
      onFocus={onActivate}
      tabIndex={0}
      role="group"
      data-rec-panel={channelId ?? ""}
      data-panel-state={state}
      aria-label={
        channelId
          ? `${channelId} ${channel?.label ?? ""} — ${plate}${active ? " (selected)" : ""}`
          : "Empty camera slot"
      }
      className={cn(
        "group relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md border bg-navy-950",
        active ? "border-electric-400 ring-1 ring-electric-400/40" : "border-[#24405f]"
      )}
    >
      {/* ---- Header: channel + plate + state + controls ---- */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-1 border-b border-white/10 bg-[#0b1a2e] px-1.5",
          dense ? "h-6" : "h-7"
        )}
      >
        <Video className={cn("shrink-0 text-electric-400", dense ? "size-3" : "size-3.5")} />
        {hasChannel ? (
          <>
            <span className="shrink-0 text-[10.5px] font-semibold text-white">{plate}</span>
            <span className="shrink-0 text-[9px] text-navy-400">-</span>
            <span className="min-w-0 truncate text-[10px] text-navy-200">
              {channel.id}
              {!dense && ` - ${channel.label}`}
            </span>
            <span
              className={cn(
                "ml-auto flex shrink-0 items-center gap-1 text-[9.5px] font-semibold",
                state === "frame" ? "text-green-400" : state === "gap" ? "text-orange-300" : "text-navy-400"
              )}
              title={
                state === "frame"
                  ? "A recording covers the current position"
                  : state === "gap"
                    ? "No recording on this channel at the current position"
                    : "This channel has no recording in the selected window"
              }
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  state === "frame" ? "bg-green-400" : state === "gap" ? "bg-orange-300" : "bg-navy-500"
                )}
              />
              {!dense && (state === "frame" ? "Recorded" : state === "gap" ? "Gap" : "No data")}
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute();
              }}
              aria-label={muted ? `Unmute ${channel.id}` : `Mute ${channel.id}`}
              aria-pressed={!muted}
              title={muted ? "Unmute this channel" : "Mute this channel"}
              className="ml-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm text-navy-300 hover:bg-white/10 hover:text-white [&_svg]:size-3"
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFullscreen();
              }}
              aria-label={fullscreen ? "Exit fullscreen for this camera" : "Open this camera fullscreen"}
              title={fullscreen ? "Exit fullscreen" : "Fullscreen this camera"}
              className="flex size-5 shrink-0 items-center justify-center rounded-sm text-navy-300 hover:bg-white/10 hover:text-white [&_svg]:size-3"
            >
              {fullscreen ? <Minimize2 /> : <Maximize2 />}
            </button>
          </>
        ) : (
          <span className="text-[10px] text-navy-400">Empty slot</span>
        )}
      </div>

      {/* ---- Video surface ---- */}
      <div className="relative min-h-0 flex-1">
        {state === "loading" && (
          <Placeholder
            icon={<Loader2 className="animate-spin" />}
            title="Loading Recording"
            note="Reading the device index…"
            dense={dense}
          />
        )}

        {state === "empty-search" && (
          <Placeholder
            icon={<Video />}
            title="No Recording Available"
            note="Run a search to load this channel's recordings."
            dense={dense}
          />
        )}

        {state === "unavailable" && (
          <Placeholder
            icon={<WifiOff />}
            title="Channel Unavailable"
            note={`${channelId ?? "This channel"} has no recording in the selected window.`}
            dense={dense}
            tone="muted"
          />
        )}

        {state === "gap" && (
          <Placeholder
            icon={<AlertTriangle />}
            title="No Recording"
            note="Nothing recorded on this channel at this position."
            dense={dense}
            tone="warn"
          />
        )}

        {state === "frame" && (
          <div className="absolute inset-0 bg-[#0b1a2e]">
            {/* Signal raster: clearly a stand-in, not footage. */}
            <div className="absolute inset-0 opacity-[0.14] rl-video-raster" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-3 text-center">
              <Video className={cn("text-navy-500", dense ? "size-4" : "size-6")} />
              {!dense && (
                <span className="text-[9.5px] font-semibold tracking-[0.14em] text-navy-300">
                  RECORDED FRAME
                </span>
              )}
              {!dense && (
                <span className="max-w-[240px] text-[9px] leading-3 text-navy-500">
                  Playback stream is not connected — this panel will show {channelId} footage once the
                  recording service is available.
                </span>
              )}
            </div>
            {/* Overlays, as in the reference: resolution bottom-left, clock bottom-right */}
            <span className="absolute bottom-1 left-1 rounded-sm bg-black/55 px-1 py-px text-[9px] font-semibold text-white/90">
              {channel?.resolution ?? "HD"}
            </span>
            <span className="absolute bottom-1 right-1 rounded-sm bg-black/55 px-1 py-px text-[9px] font-medium tabular-nums text-white/85">
              {timestamp}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function Placeholder({
  icon,
  title,
  note,
  dense,
  tone = "default",
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  dense: boolean;
  tone?: "default" | "muted" | "warn";
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-3 text-center">
      <span
        className={cn(
          "[&_svg]:size-4",
          tone === "warn" ? "text-orange-300" : tone === "muted" ? "text-navy-500" : "text-navy-400"
        )}
      >
        {icon}
      </span>
      <span
        className={cn(
          "font-semibold",
          dense ? "text-[9.5px]" : "text-[11px]",
          tone === "warn" ? "text-orange-200" : "text-navy-200"
        )}
      >
        {title}
      </span>
      {!dense && <p className="max-w-[230px] text-[9px] leading-3 text-navy-500">{note}</p>}
    </div>
  );
}

/** State for one channel given the index and the playhead. */
export function panelStateFor(
  index: RecordingIndex | null,
  status: "idle" | "loading" | "ready" | "error",
  channel: RecordingChannel | null,
  channelId: string | null,
  cursorMs: number
): PanelState {
  if (!channelId) return "empty-search";
  if (status === "loading") return "loading";
  if (!index || status === "idle") return "empty-search";
  if (!channel || channel.unavailable) return "unavailable";
  const covered = index.segments.some(
    (s) => s.channel === channelId && s.kind !== "gap" && cursorMs >= s.startMs && cursorMs < s.endMs
  );
  return covered ? "frame" : "gap";
}
