import type { CameraId } from "./videoCameras";

/*
 * STREAMING INTEGRATION LAYER
 *
 * The only place that knows how a video stream is obtained. The UI calls
 * `requestStream()` and renders whatever state it reports; it never constructs a
 * URL, a protocol or a credential itself.
 *
 * WHY THIS IS A SEPARATE MODULE
 *
 * Commercial MDVR streaming cannot be done from the browser directly:
 *
 *   RTSP   – not playable by browsers; requires a gateway that republishes it
 *            (e.g. restreamer / MediaMTX) as HLS or WebRTC.
 *   HLS    – playable (hls.js), but the manifest URL is issued per session.
 *   WebRTC – playable, but requires a signalling exchange with the gateway.
 *
 * In all three cases the stream URL is short-lived and credential-bearing, so it
 * MUST be minted server-side and must never appear in frontend source. This
 * module therefore models the call to that backend:
 *
 *   POST /api/v1/video/sessions
 *   { plate, channel, quality } -> { url, protocol, expiresAt }
 *
 * `DEMO_MODE` is true because no gateway is connected. Nothing below pretends a
 * stream exists: every state carries `simulated: true`, and the UI labels it as
 * such on the panel, the toolbar and the status bar.
 */

export type StreamQuality = "sub" | "main";

export const QUALITY_META: Record<
  StreamQuality,
  { label: string; short: string; resolution: string; bitrate: string; purpose: string }
> = {
  sub: {
    label: "Sub Stream",
    short: "SUB",
    resolution: "640 × 360",
    bitrate: "~256 kbps",
    purpose: "Optimised for multiple simultaneous panels",
  },
  main: {
    label: "Main Stream",
    short: "MAIN",
    resolution: "1920 × 1080",
    bitrate: "~2 Mbps",
    purpose: "High quality for viewing one camera in detail",
  },
};

/**
 * Protocols the gateway can be configured to publish. Recorded here so the
 * integration contract is explicit and the backend team knows what to implement.
 */
export type StreamProtocol = "hls" | "webrtc" | "rtsp-gateway";

export const SUPPORTED_PROTOCOLS: StreamProtocol[] = ["hls", "webrtc", "rtsp-gateway"];

/** Set to false once `POST /api/v1/video/sessions` is implemented. */
export const DEMO_MODE = true;

export type StreamStatus =
  /** Requesting the session from the gateway. */
  | "connecting"
  /** Session issued, player is buffering the first frames. */
  | "buffering"
  /** Frames arriving. In demo mode this means the simulated session is live. */
  | "playing"
  /** User paused; session held open. */
  | "paused"
  /** Session request failed or the gateway refused the stream. */
  | "error"
  /** Camera is not reporting — the MDVR has no frames for this channel. */
  | "no-signal";

export interface StreamSession {
  plate: string;
  channel: CameraId;
  quality: StreamQuality;
  protocol: StreamProtocol;
  /**
   * Playback URL minted by the gateway. Always null in demo mode: no manifest
   * exists until the backend issues one.
   */
  url: string | null;
  /** True while the data is simulated rather than a real MDVR feed. */
  simulated: boolean;
}

export interface RequestStreamArgs {
  plate: string;
  channel: CameraId;
  quality: StreamQuality;
  /** Aborts a superseded request (the user changed panel or quality). */
  signal?: AbortSignal;
}

/**
 * Ask the gateway for a stream session.
 *
 * Replace the body with:
 *
 *   const res = await fetch("/api/v1/video/sessions", {
 *     method: "POST",
 *     headers: { "content-type": "application/json" },
 *     body: JSON.stringify({ plate, channel, quality }),
 *     signal,
 *   });
 *   if (!res.ok) throw new Error(`gateway ${res.status}`);
 *   return res.json() as Promise<StreamSession>;
 *
 * The backend holds the MDVR credentials and mints the short-lived URL; the
 * browser never sees RTSP details.
 */
export async function requestStream({ plate, channel, quality, signal }: RequestStreamArgs): Promise<StreamSession> {
  /* Demo mode: no network call, no manifest, no invented video. The session is
     an explicit placeholder that the player renders as a simulated panel. */
  await delay(320, signal);
  return {
    plate,
    channel,
    quality,
    protocol: "hls",
    url: null,
    simulated: true,
  };
}

/** Release a session when a panel is cleared or reassigned. */
export async function releaseStream(session: StreamSession | null): Promise<void> {
  if (!session || session.simulated) return;
  /* await fetch(`/api/v1/video/sessions/${session.id}`, { method: "DELETE" }); */
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(id);
      reject(new DOMException("aborted", "AbortError"));
    });
  });
}

/**
 * Human-readable reason a channel produced no picture. Used by the panel's
 * no-signal state so the operator is told why, not just shown a blank box.
 */
export function noSignalReason(kind: "disconnected" | "no-signal" | "offline"): string {
  if (kind === "offline") return "Vehicle is offline — the gateway has no route to this MDVR.";
  if (kind === "disconnected") return "Camera disconnected — no video signal on this channel.";
  return "No signal — the MDVR is reporting the channel but not sending frames.";
}
