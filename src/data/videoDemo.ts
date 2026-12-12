import type { Vehicle } from "@/types/fleet";
import { hashString, mulberry32 } from "./sim";
import { SIM_NOW_MS } from "./vehicles";
import type { CameraId } from "./videoCameras";

/*
 * DEMO DATA FOR THE VIDEO MONITOR SUPPORTING TABS
 *
 * Three deliberately different honesty levels, because the underlying services
 * genuinely differ:
 *
 *   PLAYBACK      – a sample timeline is available. It is labelled SAMPLE and is
 *                   generated from the vehicle's own recorded trail, so scrubbing
 *                   it moves a marker along coordinates that vehicle really has.
 *   MEDIA FILES   – NO file listing is fabricated. No storage/SD-card API is
 *                   connected, so the tab shows a query form plus an explicit
 *                   empty state naming the missing service.
 *   COMMANDS      – no device API, so nothing is ever reported as sent. Commands
 *                   can be composed and confirmed, and are then recorded as
 *                   "not sent" with the reason, which is the truthful outcome.
 */

/* ------------------------------------------------------------------ */
/* Playback sample                                                     */
/* ------------------------------------------------------------------ */

export interface PlaybackClip {
  plate: string;
  channel: CameraId;
  /** Total clip length in seconds. */
  durationSec: number;
  /** Human label shown next to the transport controls. */
  label: string;
  /** Explicitly a demonstration timeline, not recorded footage. */
  simulated: true;
}

/** Speed multipliers offered by the playback bar. */
export const PLAYBACK_SPEEDS = [1, 2, 4, 8, 16] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

/**
 * Build the sample clip for a channel.
 *
 * The duration is derived from the vehicle so different vehicles have visibly
 * different clip lengths, but it is always labelled as a sample.
 */
export function playbackClip(plate: string, channel: CameraId): PlaybackClip {
  const rand = mulberry32(hashString(`${plate}:${channel}:clip`));
  const durationSec = Math.round((300 + rand() * 900) / 30) * 30; // 5–20 min, on the half minute
  return {
    plate,
    channel,
    durationSec,
    label: `Sample clip · ${plate} ${channel}`,
    simulated: true,
  };
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/* ------------------------------------------------------------------ */
/* Media files                                                         */
/* ------------------------------------------------------------------ */

export interface MediaQuery {
  plate: string;
  channel: CameraId | "all";
  /** yyyy-mm-dd (date input value) */
  date: string;
  startTime: string;
  endTime: string;
}

export interface MediaFileRecord {
  id: string;
  fileName: string;
  durationSec: number;
  sizeMb: number;
  channel: CameraId;
  startIso: string;
}

/**
 * Recording list for a query.
 *
 * Always empty: there is no SD-card / NVR storage service connected, and the
 * requirement is explicitly not to fabricate recording files. The caller renders
 * an empty state that explains why.
 */
export function searchMedia(_query: MediaQuery): { files: MediaFileRecord[]; available: false; reason: string } {
  return {
    files: [],
    available: false,
    reason:
      "No media storage service is connected. Recording listings are served by the MDVR file API (GET /api/v1/video/media), which is not available in this build.",
  };
}

/* ------------------------------------------------------------------ */
/* Command tracking                                                    */
/* ------------------------------------------------------------------ */

/** Commands the MDVR protocol supports, exposed as a catalogue for the UI. */
export const COMMAND_CATALOGUE = [
  { id: "locate", label: "Request location", description: "Ask the device to report its position immediately." },
  { id: "snapshot", label: "Remote snapshot", description: "Capture a still from the selected channel." },
  { id: "record-on", label: "Start recording", description: "Begin continuous recording on the device." },
  { id: "record-off", label: "Stop recording", description: "End continuous recording." },
  { id: "reboot", label: "Reboot device", description: "Restart the MDVR firmware." },
  { id: "sync-time", label: "Synchronise clock", description: "Push the server time to the device." },
] as const;

export type CommandId = (typeof COMMAND_CATALOGUE)[number]["id"];

/**
 * Command outcome. There is no device API, so a confirmed command is recorded as
 * `not-sent` rather than pretending it was transmitted.
 */
export type CommandStatus = "not-sent" | "queued" | "acked" | "failed";

export interface CommandRecord {
  id: string;
  plate: string;
  deviceNo: string;
  command: string;
  status: CommandStatus;
  requestMs: number;
  responseMs: number | null;
  /** Truthful explanation of the outcome. */
  result: string;
}

let commandSeq = 0;

/**
 * Record an operator's command attempt.
 *
 * With no device API there is nothing to transmit, so the record says exactly
 * that. It is still useful: the operator sees their request, its target device
 * and why it did not leave the platform.
 */
export function submitCommand(v: Vehicle, commandId: CommandId, nowMs = Date.now()): CommandRecord {
  const meta = COMMAND_CATALOGUE.find((c) => c.id === commandId);
  commandSeq += 1;
  return {
    id: `CMD-${String(commandSeq).padStart(4, "0")}`,
    plate: v.plate,
    deviceNo: v.deviceNo,
    command: meta?.label ?? commandId,
    status: "not-sent",
    requestMs: nowMs,
    responseMs: null,
    result: "Not transmitted — no device command API connected (POST /api/v1/devices/{id}/commands).",
  };
}

export const COMMAND_STATUS_META: Record<CommandStatus, { label: string; className: string }> = {
  "not-sent": { label: "Not sent", className: "bg-slate-100 text-slate-600 border-slate-200" },
  queued: { label: "Queued", className: "bg-electric-50 text-electric-700 border-electric-100" },
  acked: { label: "Acknowledged", className: "bg-green-50 text-green-700 border-green-200" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700 border-red-200" },
};

/* ------------------------------------------------------------------ */
/* GPS monitor rows                                                    */
/* ------------------------------------------------------------------ */

export interface GpsRow {
  plate: string;
  company: string;
  grouping: string;
  lines: number;
  gpsMs: number;
  lat: number;
  lng: number;
  speed: number;
  location: string;
  status: Vehicle["status"];
}

/**
 * GPS monitor rows, built from the real fleet dataset.
 *
 * Coordinates, speed and location are the vehicles' actual current values, so
 * this table is a genuine view of application state rather than invented data.
 * `grouping` is the vehicle's type, and `lines` is the number of healthy camera
 * channels reported by the MDVR profile.
 */
export function gpsRows(vehicles: Vehicle[], channelsFor: (plate: string) => number): GpsRow[] {
  return vehicles.map((v) => ({
    plate: v.plate,
    company: v.company,
    grouping: v.type,
    lines: channelsFor(v.plate),
    gpsMs: Date.parse(v.gpsTime) || SIM_NOW_MS,
    lat: v.lat,
    lng: v.lng,
    speed: Math.round(v.speed),
    location: v.location,
    status: v.status,
  }));
}

/** CSV export of the GPS table, honouring whatever sort/filter is on screen. */
export function gpsToCsv(rows: GpsRow[]): string {
  const head = ["Vehicle", "Company", "Grouping", "Lines", "GPS Time", "Longitude", "Latitude", "Speed (km/h)", "Location", "Status"];
  const body = rows.map((r) =>
    [
      r.plate,
      r.company,
      r.grouping,
      r.lines,
      new Date(r.gpsMs).toISOString(),
      r.lng.toFixed(5),
      r.lat.toFixed(5),
      r.speed,
      r.location,
      r.status,
    ]
      .map((c) => `"${String(c).replace(/"/g, '""')}"`)
      .join(",")
  );
  return [head.join(","), ...body].join("\n");
}
