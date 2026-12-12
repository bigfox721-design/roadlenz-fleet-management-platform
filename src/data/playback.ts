import type { Vehicle } from "@/types/fleet";
import { hashString, mulberry32 } from "./sim";
import { SIM_NOW_MS } from "./vehicles";
import { CAMERA_LABELS, videoProfile, type CameraId } from "./videoCameras";

/*
 * RECORDING RETRIEVAL LAYER
 *
 * The data contract a real MDVR / recording-index service has to satisfy. The
 * UI only ever sees these types, so swapping the demo producer for an HTTP call
 * is a single-function change (`fetchRecordingIndex`) and nothing else moves.
 *
 *   fetchRecordingIndex()  ← replace the body with
 *                            GET /api/v1/recordings?plate=&from=&to=&source=
 *
 * HONESTY
 * No recording service is connected in this deployment, so every index this
 * module returns carries `simulated: true` and the UI labels it DEMO
 * accordingly. Nothing here is presented as real footage: the panels render
 * explicit placeholders, never stand-in video.
 *
 * Everything is derived from the plate + window seed, so a search always
 * returns the same index — reloading cannot make recordings appear or vanish.
 */

/* ------------------------------------------------------------------ */
/* Recording sources                                                   */
/* ------------------------------------------------------------------ */

export type RecordingSource = "sd" | "mdvr" | "server";

export interface SourceMeta {
  id: RecordingSource;
  label: string;
  /** Short line shown under the selector when this source is chosen. */
  note: string;
  /** False when the platform has no service for this source. */
  available: boolean;
}

/**
 * Device SD card and on-device MDVR storage are supported by the hardware
 * profile. Server-side recording needs a storage service that is not deployed,
 * so it is listed but explicitly unavailable — the UI disables it with a
 * reason rather than pretending it works.
 */
export const SOURCES: SourceMeta[] = [
  {
    id: "sd",
    label: "Device SD Card",
    note: "Files indexed on the MDVR's local SD card.",
    available: true,
  },
  {
    id: "mdvr",
    label: "MDVR Storage",
    note: "Internal MDVR storage volume.",
    available: true,
  },
  {
    id: "server",
    label: "Server Recording",
    note: "Requires a cloud storage service — not connected.",
    available: false,
  },
];

export function sourceMeta(id: RecordingSource): SourceMeta {
  return SOURCES.find((s) => s.id === id) ?? SOURCES[0];
}

/* ------------------------------------------------------------------ */
/* Query + index types                                                 */
/* ------------------------------------------------------------------ */

export interface PlaybackQuery {
  plate: string;
  source: RecordingSource;
  /** Inclusive window start, epoch ms. */
  fromMs: number;
  /** Exclusive window end, epoch ms. */
  toMs: number;
  /**
   * Channels the vehicle's MDVR is actually fitted with. Supplied locally from
   * the device profile; a real API would return this in the index response.
   */
  channels: CameraId[];
  /** Recording resolution per channel, parallel to `channels`. */
  resolutions: string[];
}

export type SegmentKind = "recording" | "gap" | "event";

/** One continuous run on one channel's timeline. */
export interface RecordingSegment {
  channel: CameraId;
  kind: SegmentKind;
  startMs: number;
  endMs: number;
  /** Event caption for `kind === "event"`, e.g. "Harsh braking". */
  label?: string;
}

export interface RecordingFile {
  id: string;
  name: string;
  channel: CameraId;
  startMs: number;
  endMs: number;
  sizeMb: number;
  kind: SegmentKind;
}

export interface RecordingEventRow {
  id: string;
  t: number;
  channel: CameraId;
  type: string;
  description: string;
  severity: "High" | "Medium" | "Info";
}

/** A channel as it appears in the wall for this search. */
export interface RecordingChannel {
  id: CameraId;
  label: string;
  /** "FHD" / "HD" / "SD" — the resolution the device records at. */
  resolution: string;
  /** Coverage on this channel inside the session span, in ms. */
  recordedMs: number;
  /** True when this channel has no recording at all in the window. */
  unavailable: boolean;
  hasEvent: boolean;
}

export interface RecordingIndex {
  plate: string;
  source: RecordingSource;
  /** The search window the operator asked for. */
  query: { fromMs: number; toMs: number };
  /**
   * The span the device actually has material for, clipped to the window.
   * This is what the scrubber and the channel timelines are laid out against —
   * it is usually shorter than the requested window.
   */
  session: { startMs: number; endMs: number };
  durationMs: number;
  channels: RecordingChannel[];
  segments: RecordingSegment[];
  files: RecordingFile[];
  events: RecordingEventRow[];
  /** Sum of recorded (non-gap) time across all channels. */
  recordedMs: number;
  /** Explicit demonstration flag — never false in this deployment. */
  simulated: true;
  /** Set when the search produced no material at all. */
  empty: boolean;
  /** Human explanation for the empty state. */
  emptyReason: string | null;
}

/* ------------------------------------------------------------------ */
/* Time helpers                                                        */
/* ------------------------------------------------------------------ */

const MIN_MS = 60_000;

/** Local-midnight of the simulated "now". */
export function simDayStart(): number {
  const d = new Date(SIM_NOW_MS);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** `yyyy-mm-dd` for a `<input type="date">`. */
export function toDateInput(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** `HH:mm` for `<input type="time">`. */
export function toTimeInput(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Combine a date and time input into epoch ms (08:00 if the time is blank). */
export function fromInputs(date: string, time: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "08:00").split(":").map(Number);
  if (!y || !m || !d) return NaN;
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0).getTime();
}

/** 24-hour clock with seconds, as used by the transport readout. */
export function fmtClockOfDay(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** `H:MM:SS` duration, matching the transport's elapsed / total readout. */
export function fmtDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(h)}:${p(m)}:${p(s)}`;
}

export function fmtShortDate(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/* ------------------------------------------------------------------ */
/* Quick presets                                                       */
/* ------------------------------------------------------------------ */

export interface TimePreset {
  key: "2h" | "6h" | "12h" | "24h" | "yesterday" | "custom";
  label: string;
}

export const PRESETS: TimePreset[] = [
  { key: "2h", label: "2h" },
  { key: "6h", label: "6h" },
  { key: "12h", label: "12h" },
  { key: "24h", label: "24h" },
  { key: "yesterday", label: "Yesterday" },
  { key: "custom", label: "Custom" },
];

/** Resolve a preset into a concrete window, anchored on the demo clock. */
export function presetWindow(key: TimePreset["key"]): { fromMs: number; toMs: number } {
  const end = SIM_NOW_MS;
  switch (key) {
    case "2h":
      return { fromMs: end - 2 * 60 * MIN_MS, toMs: end };
    case "6h":
      return { fromMs: end - 6 * 60 * MIN_MS, toMs: end };
    case "12h":
      return { fromMs: end - 12 * 60 * MIN_MS, toMs: end };
    case "24h":
      return { fromMs: end - 24 * 60 * MIN_MS, toMs: end };
    case "yesterday": {
      const start = simDayStart() - 24 * 60 * MIN_MS;
      return { fromMs: start + 8 * 60 * MIN_MS, toMs: start + 20 * 60 * MIN_MS };
    }
    default:
      return { fromMs: simDayStart() + 8 * 60 * MIN_MS, toMs: simDayStart() + 13 * 60 * MIN_MS };
  }
}

/** Default window matches the reference console: 08:00 → 13:00 on the demo day. */
export const DEFAULT_WINDOW = presetWindow("custom");

/* ------------------------------------------------------------------ */
/* Derived device facts                                                */
/* ------------------------------------------------------------------ */

/** MDVR serial reported for a vehicle. Deterministic per plate. */
export function deviceSerial(v: Vehicle): string {
  const rand = mulberry32(hashString(`${v.plate}:mdvr-sn`));
  return String(80_000_000 + Math.floor(rand() * 19_999_999));
}

export type DeviceState = "recording" | "standby" | "offline";

export function deviceState(v: Vehicle): DeviceState {
  if (v.status === "offline") return "offline";
  if (v.status === "driving") return "recording";
  return "standby";
}

export const DEVICE_STATE_META: Record<DeviceState, { label: string; text: string; dot: string }> = {
  recording: { label: "Recording", text: "text-st-driving", dot: "bg-st-driving" },
  standby: { label: "Standby", text: "text-navy-500", dot: "bg-st-offline" },
  offline: { label: "Offline", text: "text-navy-400", dot: "bg-navy-300" },
};

/** Recording resolution per channel, from the vehicle's device profile. */
export function channelResolution(v: Vehicle, index: number): string {
  const seed = hashString(`${v.plate}:res:${index}`);
  /* Most fleets run FHD on the primary channels and HD on the rest. */
  if (index === 0) return "FHD";
  if (seed % 100 < 55) return "FHD";
  if (seed % 100 < 88) return "HD";
  return "SD";
}

/* ------------------------------------------------------------------ */
/* Index generator                                                     */
/* ------------------------------------------------------------------ */

/** Event captions used for both timeline marks and the Events tab. */
const EVENT_TYPES: { type: string; severity: "High" | "Medium" | "Info" }[] = [
  { type: "Harsh Braking", severity: "High" },
  { type: "Harsh Acceleration", severity: "Medium" },
  { type: "Over Speed", severity: "High" },
  { type: "Sudden Turn", severity: "Medium" },
  { type: "Camera Tamper", severity: "Info" },
  { type: "Driver Fatigue", severity: "Medium" },
];

/**
 * Build the recording index for a query.
 *
 * Shape of the generated data:
 *   • a session span inside the requested window (60–95% of it, offset)
 *   • per channel, a run of recording / gap / event segments
 *   • files derived from the recording segments, one per ~10 minutes
 *   • events derived from the event segments
 *
 * One channel is deliberately left without coverage for some vehicles so the
 * "Channel Unavailable" state is exercised, exactly as a real MDVR would.
 */
export function buildRecordingIndex(query: PlaybackQuery): RecordingIndex {
  const { plate, source, fromMs, toMs } = query;
  const spanMs = Math.max(MIN_MS, toMs - fromMs);
  const rand = mulberry32(hashString(`${plate}:${source}:${fromMs}:${toMs}:idx`));

  const empty = rand() < 0.06;
  if (empty) {
    return {
      plate,
      source,
      query: { fromMs, toMs },
      session: { startMs: fromMs, endMs: toMs },
      durationMs: 0,
      channels: [],
      segments: [],
      files: [],
      events: [],
      recordedMs: 0,
      simulated: true,
      empty: true,
      emptyReason:
        source === "server"
          ? "Server recording is not available in this deployment."
          : "The device returned no index for this window. It may have been powered down, or the SD card may have been formatted.",
    };
  }

  /* Session sits inside the window, so it always looks like a real download. */
  const insetStart = Math.floor(rand() * 0.18 * spanMs);
  const coverage = 0.6 + rand() * 0.35;
  const startMs = fromMs + insetStart;
  const endMs = Math.min(toMs, startMs + Math.floor(spanMs * coverage));
  const sessionMs = Math.max(5 * MIN_MS, endMs - startMs);

  const channels = recordingChannels(query, rand, sessionMs);
  const segments: RecordingSegment[] = [];
  const files: RecordingFile[] = [];
  const events: RecordingEventRow[] = [];

  for (const ch of channels) {
    if (ch.unavailable) continue;
    let cursor = startMs;
    /* Each channel starts at a slightly different offset, as real devices do. */
    cursor += Math.floor(rand() * 6 * MIN_MS);

    while (cursor < startMs + sessionMs) {
      const roll = rand();
      const chunkLen = (6 + Math.floor(rand() * 16)) * MIN_MS;
      const chunkEnd = Math.min(startMs + sessionMs, cursor + chunkLen);
      if (chunkEnd - cursor < MIN_MS) break;

      if (roll < 0.14) {
        segments.push({ channel: ch.id, kind: "gap", startMs: cursor, endMs: chunkEnd });
      } else if (roll < 0.24) {
        const ev = EVENT_TYPES[Math.floor(rand() * EVENT_TYPES.length)];
        segments.push({
          channel: ch.id,
          kind: "event",
          startMs: cursor,
          endMs: chunkEnd,
          label: ev.type,
        });
        events.push({
          id: `${plate}-${ch.id}-${cursor}`,
          t: cursor,
          channel: ch.id,
          type: ev.type,
          description: `${ev.type} detected on ${CAMERA_LABELS[ch.id]} while ${ch.id === "CH1" ? "travelling" : "recording"}.`,
          severity: ev.severity,
        });
      } else {
        segments.push({ channel: ch.id, kind: "recording", startMs: cursor, endMs: chunkEnd });
        /* Split long runs into device-sized files (~8–12 min). */
        let fileStart = cursor;
        while (fileStart < chunkEnd) {
          const fileEnd = Math.min(chunkEnd, fileStart + (8 + Math.floor(rand() * 5)) * MIN_MS);
          const secs = (fileEnd - fileStart) / 1000;
          files.push({
            id: `${plate}-${ch.id}-${fileStart}`,
            name: `${plate}_${ch.id}_${fileStamp(fileStart)}.mp4`,
            channel: ch.id,
            startMs: fileStart,
            endMs: fileEnd,
            sizeMb: Math.round(secs * (0.11 + rand() * 0.06) * 10) / 10,
            kind: "recording",
          });
          fileStart = fileEnd;
        }
      }
      cursor = chunkEnd;
    }
  }

  events.sort((a, b) => a.t - b.t);
  files.sort((a, b) => a.startMs - b.startMs);

  const recordedMs = segments
    .filter((s) => s.kind !== "gap")
    .reduce((n, s) => n + (s.endMs - s.startMs), 0);

  return {
    plate,
    source,
    query: { fromMs, toMs },
    session: { startMs, endMs: startMs + sessionMs },
    durationMs: sessionMs,
    channels,
    segments,
    files,
    events,
    recordedMs,
    simulated: true,
    empty: false,
    emptyReason: null,
  };
}

/** Channel descriptors for this search. */
function recordingChannels(query: PlaybackQuery, rand: () => number, sessionMs: number): RecordingChannel[] {
  /* The channel set comes from the vehicle's real fitted hardware profile, so a
     two-camera van never shows a four-channel grid of imaginary feeds. */
  return query.channels.map((id, i) => {
    const unavailable = i > 0 && rand() < 0.12;
    const ratio = unavailable ? 0 : 0.55 + rand() * 0.45;
    return {
      id,
      label: CAMERA_LABELS[id],
      resolution: query.resolutions[i] ?? "HD",
      recordedMs: Math.round(sessionMs * ratio),
      unavailable,
      hasEvent: false,
    } satisfies RecordingChannel;
  });
}

/** `20261123T081500` style stamp used in file names. */
function fileStamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/* ------------------------------------------------------------------ */
/* Async entry point                                                   */
/* ------------------------------------------------------------------ */

export interface FetchOptions {
  signal?: AbortSignal;
}

/** Artificial latency so loading states are real, not decorative. */
const LATENCY_MS = 420;

/**
 * Retrieve the recording index.
 *
 * This is the single integration point for a real service. Replace the body
 * with:
 *
 *   const res = await fetch(`/api/v1/recordings?plate=${plate}&from=${fromMs}&to=${toMs}&source=${source}`, { signal });
 *   if (!res.ok) throw new Error(`Recording index request failed (${res.status})`);
 *   return normaliseIndex(await res.json());
 *
 * The returned object keeps `simulated` so the UI can label the data honestly.
 */
export async function fetchRecordingIndex(
  query: PlaybackQuery,
  { signal }: FetchOptions = {}
): Promise<RecordingIndex> {
  await delay(LATENCY_MS, signal);
  return buildRecordingIndex(query);
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(abortError());
      },
      { once: true }
    );
  });
}

function abortError() {
  const e = new Error("Aborted");
  e.name = "AbortError";
  return e;
}

/* ------------------------------------------------------------------ */
/* Channels for a vehicle                                             */
/* ------------------------------------------------------------------ */

/** Channel ids the device on this vehicle can actually record. */
export function recordableChannels(v: Vehicle): CameraId[] {
  return videoProfile(v).channels.map((c) => c.id);
}

/**
 * Build a query for a vehicle, pulling its fitted channel set and recording
 * resolutions from the device profile so the index can never advertise channels
 * the hardware does not have.
 */
export function queryFor(
  v: Vehicle,
  source: RecordingSource,
  window: { fromMs: number; toMs: number }
): PlaybackQuery {
  const channels = recordableChannels(v);
  return {
    plate: v.plate,
    source,
    fromMs: window.fromMs,
    toMs: window.toMs,
    channels,
    resolutions: channels.map((_, i) => channelResolution(v, i)),
  };
}
