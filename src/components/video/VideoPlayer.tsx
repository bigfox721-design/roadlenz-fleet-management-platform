import { Pause, Video, WifiOff } from "lucide-react";
import { cn } from "@/utils/cn";
import { QUALITY_META } from "@/data/videoStream";
import type { PanelState } from "@/hooks/useVideoWall";

/*
 * VIDEO PLAYER
 *
 * The only component that will own a real media element. No MDVR gateway is
 * connected, so there is no URL to play and this renders an explicit, labelled
 * placeholder for each connection state — never an unrelated clip standing in
 * for live footage.
 *
 * Integration point: when `POST /api/v1/video/sessions` starts returning a
 * WebRTC/HLS URL, replace the placeholder branch below with the player for that
 * transport. Nothing else in the module needs to change.
 */

export function VideoPlayer({ panel, dense }: { panel: PanelState; dense: boolean }) {
  const session = panel.session;
  const simulated = session?.simulated ?? true;

  if (panel.status === "no-signal" || panel.status === "error") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-navy-950 px-3 text-center">
        <WifiOff className={cn("text-navy-500", dense ? "size-4" : "size-6")} />
        {!dense && <span className="text-[10px] font-semibold tracking-[0.14em] text-navy-400">NO SIGNAL</span>}
        {!dense && <p className="max-w-[220px] text-[9.5px] leading-3 text-navy-500">{panel.reason}</p>}
      </div>
    );
  }

  if (panel.status === "connecting" || panel.status === "buffering") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-navy-950">
        <span className={cn("animate-spin rounded-full border-2 border-navy-700 border-t-electric-400", dense ? "size-4" : "size-6")} />
        {!dense && (
          <span className="text-[10px] font-medium tracking-[0.12em] text-navy-400">
            {panel.status === "connecting" ? "REQUESTING SESSION" : "BUFFERING"}
          </span>
        )}
      </div>
    );
  }

  /* playing / paused */
  return (
    <div className="absolute inset-0 bg-navy-950">
      {/* Simulated raster: a subtle signal pattern, never fake footage. */}
      <div className="absolute inset-0 opacity-[0.13] rl-video-raster" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
        {panel.status === "paused" ? (
          <Pause className={cn("text-navy-400", dense ? "size-4" : "size-6")} />
        ) : (
          <Video className={cn("text-navy-500", dense ? "size-4" : "size-6")} />
        )}
        {!dense && (
          <>
            <span className="text-[10px] font-semibold tracking-[0.16em] text-navy-300">
              {panel.status === "paused" ? "PAUSED" : simulated ? "SIMULATED STREAM" : "LIVE"}
            </span>
            <span className="text-[9px] text-navy-500">
              {QUALITY_META[session?.quality ?? "sub"].resolution} · no media source connected
            </span>
          </>
        )}
      </div>
    </div>
  );
}

