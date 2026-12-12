import type { Vehicle } from "@/types/fleet";
import { hashString } from "./sim";

/*
 * CAMERA / MDVR CAPABILITY DATA
 *
 * Which camera channels a vehicle actually has. Kept separate from the fleet
 * roster and from the streaming layer:
 *
 *   videoCameras.ts   what hardware each vehicle reports  (this file)
 *   videoStream.ts    how a stream is requested and played
 *   components/video  presentation only
 *
 * Availability is vehicle-specific and deterministic: a plate always reports the
 * same channel set, so the navigator and the grid cannot disagree across reloads.
 * Not every vehicle has eight cameras — light vans carry one or two, heavy trucks
 * four or five, passenger buses up to seven.
 */

export const CAMERA_LABELS = {
  CH1: "Front Camera",
  CH2: "Rear Camera",
  CH3: "Left Camera",
  CH4: "Right Camera",
  CH5: "Driver Cabin",
  CH6: "Passenger Cabin",
  CH7: "Additional Camera",
  CH8: "Additional Camera",
} as const;

export type CameraId = keyof typeof CAMERA_LABELS;

export const CAMERA_IDS: CameraId[] = ["CH1", "CH2", "CH3", "CH4", "CH5", "CH6", "CH7", "CH8"];

/** Per-channel health reported by the MDVR. */
export type ChannelHealth = "online" | "disconnected" | "no-signal";

export interface CameraChannel {
  id: CameraId;
  label: string;
  health: ChannelHealth;
}

/**
 * Overall video capability of a vehicle, used for the sidebar's four distinct
 * visual states.
 *   capable    – online and at least one healthy camera
 *   no-video   – online but the MDVR reports no usable channel
 *   offline    – not reporting at all
 *   partial    – capable, but some channels are down
 */
export type VideoCapability = "capable" | "partial" | "no-video" | "offline";

export interface VehicleVideo {
  plate: string;
  capability: VideoCapability;
  channels: CameraChannel[];
  /** Convenience: number of channels in `online` health. */
  liveChannels: number;
}

/** Channel set by vehicle type — what that class of vehicle is actually fitted with. */
const CHANNELS_BY_TYPE: Record<string, CameraId[]> = {
  "Container Truck": ["CH1", "CH2", "CH3", "CH4"],
  "Tipper Truck": ["CH1", "CH2", "CH3", "CH4"],
  Tanker: ["CH1", "CH2", "CH3", "CH4", "CH5"],
  "Passenger Bus": ["CH1", "CH2", "CH3", "CH4", "CH5", "CH6", "CH7"],
  "Mini Truck": ["CH1", "CH2"],
  "Cargo Van": ["CH1", "CH2", "CH3"],
};

const DEFAULT_CHANNELS: CameraId[] = ["CH1", "CH2"];

/**
 * The channels fitted to a vehicle.
 *
 * A very small deterministic variation is applied on top of the type default
 * (some trucks are fitted with only the front pair) so the fleet does not look
 * mechanically uniform, but it never changes for the same plate.
 */
function fittedChannels(v: Vehicle): CameraId[] {
  const rand = hashString(`${v.plate}-cameras`);
  const base = CHANNELS_BY_TYPE[v.type] ?? DEFAULT_CHANNELS;

  /* ~15% of vehicles were fitted with just the first two channels. */
  if (rand % 100 < 15 && base.length > 2) return base.slice(0, 2);
  return base;
}

/**
 * Full video profile for a vehicle.
 *
 * Health is derived from the vehicle's own status, so the navigator, the panels
 * and the map all tell the same story: an offline vehicle has no reachable
 * camera, a parked one may have a dropped rear channel, and so on.
 */
export function vehicleVideo(v: Vehicle): VehicleVideo {
  const fitted = fittedChannels(v);
  const seed = hashString(`${v.plate}-camhealth`);

  const channels: CameraChannel[] = fitted.map((id, i) => {
    const label = CAMERA_LABELS[id];
    if (v.status === "offline") {
      return { id, label, health: "disconnected" as ChannelHealth };
    }

    /* Deterministic per-channel degradation. Front camera is the most reliable
       wiring, so it is never the one that drops. */
    const roll = (seed >>> (i * 3)) % 100;
    if (id !== "CH1" && roll < 12) return { id, label, health: "disconnected" as ChannelHealth };
    if (id !== "CH1" && roll < 20) return { id, label, health: "no-signal" as ChannelHealth };
    return { id, label, health: "online" as ChannelHealth };
  });

  const liveChannels = channels.filter((c) => c.health === "online").length;
  const capability: VideoCapability =
    v.status === "offline"
      ? "offline"
      : liveChannels === 0
        ? "no-video"
        : liveChannels === channels.length
          ? "capable"
          : "partial";

  return { plate: v.plate, capability, channels, liveChannels };
}

/** Memoised fleet-wide lookup, so profiles are computed once per plate. */
const profileCache = new Map<string, VehicleVideo>();

export function videoProfile(v: Vehicle): VehicleVideo {
  const hit = profileCache.get(v.plate);
  /* Status can change on a telemetry tick, so the cached entry is only reused
     when the vehicle's own status still matches the capability it encodes. */
  if (hit) {
    const expected: VideoCapability =
      v.status === "offline" ? "offline" : hit.liveChannels === 0 ? "no-video" : hit.liveChannels === hit.channels.length ? "capable" : "partial";
    if (hit.capability === expected) return hit;
  }
  const next = vehicleVideo(v);
  profileCache.set(v.plate, next);
  return next;
}

/** True when the vehicle is online and has at least one healthy channel. */
export function isVideoCapable(v: Vehicle): boolean {
  if (v.status === "offline") return false;
  return videoProfile(v).liveChannels > 0;
}

export const CAPABILITY_META: Record<
  VideoCapability,
  { label: string; description: string; text: string; dot: string }
> = {
  capable: {
    label: "Video ready",
    description: "Online with all channels healthy",
    text: "text-green-700",
    dot: "bg-st-online",
  },
  partial: {
    label: "Partial",
    description: "Online, some channels down",
    text: "text-orange-600",
    dot: "bg-st-parked",
  },
  "no-video": {
    label: "No video",
    description: "Online but no usable camera",
    text: "text-navy-500",
    dot: "bg-navy-300",
  },
  offline: {
    label: "Offline",
    description: "Not reporting to the gateway",
    text: "text-slate-500",
    dot: "bg-st-offline",
  },
};

export const CHANNEL_HEALTH_META: Record<ChannelHealth, { label: string; text: string; dot: string }> = {
  online: { label: "Live", text: "text-green-700", dot: "bg-st-online" },
  disconnected: { label: "Disconnected", text: "text-slate-500", dot: "bg-st-offline" },
  "no-signal": { label: "No signal", text: "text-orange-600", dot: "bg-st-parked" },
};
