import type { RefObject } from "react";
import { QUALITY_META } from "@/data/videoStream";
import type { PanelState } from "@/hooks/useVideoWall";

/* The player renders real media only when the gateway returns a session URL. */
export function VideoPlayer({
  panel,
  dense,
  videoRef,
  onFrameReady,
  onStreamError,
}: {
  panel: PanelState;
  dense: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  onFrameReady: () => void;
  onStreamError: () => void;
}) {
  const session = panel.session;
  const simulated = session?.simulated ?? true;

  if (panel.status === "no-signal" || panel.status === "error") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-navy-950 px-3 text-center">
        {!dense && <span className="text-xs font-medium text-navy-200">Camera offline</span>}
        {!dense && <p className="max-w-[220px] text-xs leading-4 text-navy-500">{panel.reason}</p>}
      </div>
    );
  }

  if (session?.url) {
    return (
      <div className="absolute inset-0 bg-black">
        <video
          ref={videoRef}
          src={session.url}
          crossOrigin="anonymous"
          autoPlay
          playsInline
          muted={panel.muted}
          onLoadedData={onFrameReady}
          onError={onStreamError}
          className="h-full w-full object-contain"
        />
        {(panel.status === "connecting" || panel.status === "buffering") && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/30">
            <span className="animate-spin rounded-full border-[3px] border-white/20 border-t-electric-400" style={{ width: dense ? 16 : 32, height: dense ? 16 : 32 }} />
          </span>
        )}
      </div>
    );
  }

  if (panel.status === "connecting" || panel.status === "buffering") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#0b1a2e]">
        <span className="animate-spin rounded-full border-[3px] border-white/15 border-t-electric-400" style={{ width: dense ? 16 : 32, height: dense ? 16 : 32 }} />
        {!dense && <span className="text-xs font-medium text-navy-200">{panel.status === "connecting" ? "Connecting to stream..." : "Buffering..."}</span>}
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-[#0b1a2e]">
      <div className="absolute inset-0 opacity-[0.13] rl-video-raster" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
        {!dense && (
          <>
            <span className="text-xs font-semibold tracking-[0.16em] text-navy-300">{panel.status === "paused" ? "PAUSED" : simulated ? "DEMO STREAM" : "LIVE"}</span>
            <span className="text-xs text-navy-500">{QUALITY_META[session?.quality ?? "sub"].resolution} · no stream source connected</span>
          </>
        )}
      </div>
    </div>
  );
}
