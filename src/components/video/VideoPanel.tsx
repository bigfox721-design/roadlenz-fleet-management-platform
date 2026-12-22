import { useEffect, useRef, useState } from "react";
import { Camera, Maximize2, Minimize2, Pause, Play, Video, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/utils/cn";
import { QUALITY_META, type StreamQuality } from "@/data/videoStream";
import { VideoPlayer } from "./VideoPlayer";
import type { PanelState } from "@/hooks/useVideoWall";
import type { CameraChannel } from "@/data/videoCameras";

interface Props {
  panel: PanelState;
  slot: number;
  quality: StreamQuality;
  channel: CameraChannel | null;
  isActive: boolean;
  dense: boolean;
  onActivate: () => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSnapshot: () => void;
}

export function VideoPanel({
  panel,
  slot,
  quality,
  channel,
  isActive,
  dense,
  onActivate,
  onTogglePlay,
  onToggleMute,
  onSnapshot,
}: Props) {
  const assigned = panel.assignment;
  const hasSignal = panel.status === "playing" || panel.status === "paused";
  const videoRef = useRef<HTMLVideoElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fallbackFullscreen, setFallbackFullscreen] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [hasFrame, setHasFrame] = useState(false);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    const activeRecorder = recorderRef.current;
    if (activeRecorder && activeRecorder.state !== "inactive") activeRecorder.stop();
    setHasFrame(false);
    setRecording(false);
    recorderRef.current = null;
    chunksRef.current = [];
  }, [panel.assignment?.plate, panel.assignment?.channel, panel.session?.url]);

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      const active = document.fullscreenElement === panelRef.current;
      setFullscreen(active);
      if (!document.fullscreenElement) setFallbackFullscreen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && fallbackFullscreen) setFallbackFullscreen(false);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [fallbackFullscreen]);

  const toggleFullscreen = async () => {
    const element = panelRef.current;
    if (fullscreen || fallbackFullscreen) {
      if (document.fullscreenElement === element) {
        try { await document.exitFullscreen(); } catch { setFallbackFullscreen(false); }
      } else {
        setFallbackFullscreen(false);
        setFullscreen(false);
      }
      return;
    }
    if (element?.requestFullscreen) {
      try {
        await element.requestFullscreen();
        setFullscreen(true);
      } catch {
        setFallbackFullscreen(true);
      }
    } else {
      setFallbackFullscreen(true);
    }
  };

  const video = videoRef.current;
  const captureStream = (element: HTMLVideoElement) => {
    const capture = (element as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream;
    return typeof capture === "function" ? capture.call(element) : null;
  };
  const canRecord = Boolean(
    hasFrame && video && typeof (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream === "function" && typeof MediaRecorder !== "undefined"
  );
  const unavailableReason = !assigned
    ? "Choose a camera channel first"
    : panel.session?.url
      ? "Waiting for a decoded video frame"
      : "Unavailable — no live video stream is connected";

  const captureFrame = () => {
    const media = videoRef.current;
    if (!media || !hasFrame || !media.videoWidth || !media.videoHeight) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = media.videoWidth;
      canvas.height = media.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(media, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `roadlenz-${assigned?.plate ?? "camera"}-${new Date().toISOString().replace(/[:.]/g, "-")}.png`;
        anchor.click();
        URL.revokeObjectURL(url);
        onSnapshot();
      }, "image/png");
    } catch {
      // Cross-origin media without CORS permission cannot be captured by design.
    }
  };

  const toggleRecording = () => {
    const current = recorderRef.current;
    if (current && current.state !== "inactive") {
      current.stop();
      return;
    }
    const media = videoRef.current;
    if (!media || !canRecord) return;
    try {
      const stream = captureStream(media);
      if (!stream) return;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
        if (blob.size) {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = `roadlenz-${assigned?.plate ?? "camera"}-${new Date().toISOString().replace(/[:.]/g, "-")}.webm`;
          anchor.click();
          URL.revokeObjectURL(url);
        }
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        setRecording(false);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  return (
    <div
      ref={panelRef}
      onMouseDown={onActivate}
      onFocus={onActivate}
      tabIndex={0}
      role="group"
      data-panel-index={panel.index}
      data-assigned={assigned ? `${assigned.plate}:${assigned.channel}` : ""}
      aria-label={assigned ? `Panel ${slot}: ${assigned.plate} ${assigned.channel}` : `Panel ${slot} empty`}
      className={cn(
        "group relative flex min-h-0 flex-col overflow-hidden rounded-md border bg-[#0b1a2e] [container-type:inline-size] [container-name:video-panel] [&:fullscreen]:fixed [&:fullscreen]:inset-0 [&:fullscreen]:z-[2147483647] [&:fullscreen]:h-[100dvh] [&:fullscreen]:w-screen [&:fullscreen]:max-w-none [&:fullscreen]:rounded-none [&:fullscreen]:border-0",
        fallbackFullscreen && "fixed inset-0 z-[2147483647] h-[100dvh] w-screen max-w-none rounded-none border-0 before:fixed before:inset-0 before:-z-10 before:bg-black",
        fullscreen && "rounded-none border-0",
        isActive ? "border-electric-400 ring-1 ring-electric-400/50" : "border-[#2a4a72]"
      )}
    >
      <div className={cn("flex shrink-0 items-center gap-1.5 border-b border-white/10 bg-[#122744] px-2", dense ? "h-[17px]" : "h-[24px]")}>
        {assigned ? (
          <>
            <span className="truncate text-xs font-semibold text-white">{assigned.plate}</span>
            {!dense && <span className="text-xs text-navy-300">•</span>}
            <span className={cn("truncate", dense ? "text-xs text-navy-300" : "text-xs text-navy-200")}>
              {assigned.channel}{!dense && channel ? ` – ${channel.label}` : ""}
            </span>
            <span
              className={cn(
                "ml-auto flex shrink-0 items-center gap-1 text-xs font-medium",
                panel.status === "playing" ? "text-green-400" : panel.status === "paused" ? "text-navy-300" : "text-orange-400"
              )}
              title={panel.status === "no-signal" ? panel.reason ?? "No signal" : panel.status}
            >
              <span className={cn("size-1.5 rounded-full", panel.status === "playing" ? "bg-green-400" : panel.status === "paused" ? "bg-navy-400" : "bg-orange-400")} />
              {panel.status === "playing" ? "Live" : panel.status === "paused" ? "Paused" : panel.status === "connecting" || panel.status === "buffering" ? "Connecting" : panel.status === "no-signal" || panel.status === "error" ? "Offline" : "Waiting"}
            </span>
          </>
        ) : (
          <span className="truncate text-xs text-navy-400">Panel {slot} · empty</span>
        )}
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); void toggleFullscreen(); }}
          aria-label={fullscreen || fallbackFullscreen ? "Exit camera fullscreen" : "Expand camera fullscreen"}
          title={fullscreen || fallbackFullscreen ? "Exit fullscreen (Escape)" : "Expand this camera"}
          className="ml-auto flex size-5 shrink-0 items-center justify-center rounded text-navy-200 transition-colors hover:bg-white/15 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-electric-400"
        >
          {fullscreen || fallbackFullscreen ? <Minimize2 className="size-3" /> : <Maximize2 className="size-3" />}
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        {!assigned ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
            <Camera className={cn("text-navy-600", dense ? "size-4" : "size-7")} />
            {!dense && <><span className="text-xs font-semibold text-navy-400">Panel {slot}</span><span className="text-xs text-navy-500">Choose a channel</span></>}
          </div>
        ) : (
          <VideoPlayer
            panel={panel}
            dense={dense && !fullscreen && !fallbackFullscreen}
            videoRef={videoRef}
            onFrameReady={() => setHasFrame(true)}
            onStreamError={() => setHasFrame(false)}
          />
        )}

        {recording && <span className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded bg-black/70 px-1.5 py-1 text-[10px] font-bold tracking-wide text-red-400"><span className="size-1.5 animate-pulse rounded-full bg-red-500" /> REC</span>}

        {assigned && hasSignal && (!dense || fullscreen || fallbackFullscreen) && (
          <span className="absolute bottom-1.5 left-1.5 rounded-sm bg-black/55 px-1.5 py-[1px] text-xs font-bold tracking-wide text-white">
            {QUALITY_META[panel.session?.quality ?? quality].short === "SUB" ? "SD" : "FHD"}
          </span>
        )}

        {panel.snapshotTaken && <span className="absolute inset-0 flex items-center justify-center bg-white/85 text-xs font-bold tracking-wider text-navy-900">SNAPSHOT SAVED</span>}

      </div>

      <div
        role="toolbar"
        aria-label={`Panel ${slot} camera actions`}
        data-panel-actions
        className="relative z-10 box-border flex h-10 min-h-10 w-full shrink-0 items-center justify-start gap-[clamp(2px,2cqw,10px)] overflow-visible bg-black py-1 pl-[clamp(4px,2.4cqw,12px)] pr-1"
      >
        <PanelAction
          label={panel.status === "playing" ? "Pause" : "Play"}
          pressed={panel.status === "playing"}
          disabled={!assigned || !hasFrame}
          disabledReason={unavailableReason}
          onClick={() => {
            const media = videoRef.current;
            if (!media || !hasFrame) return;
            if (media.paused) void media.play().then(onTogglePlay).catch(() => undefined);
            else {
              media.pause();
              onTogglePlay();
            }
          }}
        >
          {panel.status === "playing" ? <Pause strokeWidth={2} /> : <Play strokeWidth={2} />}
        </PanelAction>
        <PanelAction
          separator
          label={panel.muted ? "Unmute" : "Mute"}
          pressed={!panel.muted}
          disabled={!assigned || !hasFrame}
          disabledReason={unavailableReason}
          onClick={onToggleMute}
        >
          {panel.muted ? <VolumeX strokeWidth={2} /> : <Volume2 strokeWidth={2} />}
        </PanelAction>
        <PanelAction separator label="Take Screenshot" disabled={!assigned || !hasFrame} disabledReason={unavailableReason} onClick={captureFrame}>
          <Camera strokeWidth={2} />
        </PanelAction>
        <PanelAction
          separator
          label={recording ? "Stop Recording" : "Start Recording"}
          disabled={!assigned || (!canRecord && !recording)}
          disabledReason={typeof MediaRecorder === "undefined" ? "Recording is not supported in this browser" : unavailableReason}
          onClick={toggleRecording}
          recording={recording}
        >
          <Video strokeWidth={2} />
        </PanelAction>
      </div>
    </div>
  );
}

function PanelAction({
  children,
  label,
  disabled,
  disabledReason,
  separator = false,
  onClick,
  recording = false,
  pressed,
}: {
  children: React.ReactNode;
  label: string;
  pressed?: boolean;
  disabled: boolean;
  disabledReason: string;
  separator?: boolean;
  onClick: () => void;
  recording?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed ?? recording}
      title={disabled ? `${label} — ${disabledReason}` : label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cn(
        "relative box-border flex h-[clamp(20px,8cqw,34px)] min-h-0 w-[clamp(20px,8cqw,34px)] min-w-0 shrink-0 items-center justify-center rounded-sm bg-transparent text-white transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-electric-400 [&_svg]:h-[clamp(12px,5cqw,22px)] [&_svg]:w-[clamp(12px,5cqw,22px)]",
        separator && "before:absolute before:-left-[clamp(2px,1.5cqw,6px)] before:top-1/2 before:h-[clamp(12px,5cqw,22px)] before:-translate-y-1/2 before:border-l before:border-white/35 before:content-['']",
        disabled ? "cursor-not-allowed opacity-55" : "hover:bg-white/15 hover:text-white",
        recording && "text-red-500 hover:text-red-400"
      )}
    >
      {children}
      {recording && <span className="absolute right-1 top-1 size-2 rounded-full bg-red-500 ring-1 ring-black" aria-label="Recording active" />}
    </button>
  );
}
