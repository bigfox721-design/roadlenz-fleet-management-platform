import type { AlarmPriority, VehicleStatus } from "@/types/fleet";

export interface StatusMeta {
  label: string;
  /** Raw colour used by map markers and charts. */
  hex: string;
  dot: string;
  badge: string;
  text: string;
  tint: string;
}

export const STATUS_META: Record<VehicleStatus, StatusMeta> = {
  online: {
    label: "Online",
    hex: "#16A34A",
    dot: "bg-st-online",
    badge: "bg-green-50 text-green-700 border-green-200",
    text: "text-green-700",
    tint: "bg-green-50",
  },
  driving: {
    label: "Driving",
    hex: "#1F6FEB",
    dot: "bg-st-driving",
    badge: "bg-electric-50 text-electric-700 border-electric-100",
    text: "text-electric-600",
    tint: "bg-electric-50",
  },
  parked: {
    label: "Parked",
    hex: "#F97316",
    dot: "bg-st-parked",
    badge: "bg-orange-50 text-orange-700 border-orange-200",
    text: "text-orange-600",
    tint: "bg-orange-50",
  },
  offline: {
    label: "Offline",
    hex: "#8B95A7",
    dot: "bg-st-offline",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    text: "text-slate-500",
    tint: "bg-slate-100",
  },
  alarm: {
    label: "Alarm",
    hex: "#DC2626",
    dot: "bg-st-alarm",
    badge: "bg-red-50 text-red-700 border-red-200",
    text: "text-red-600",
    tint: "bg-red-50",
  },
};

export const STATUS_ORDER: VehicleStatus[] = ["online", "driving", "parked", "offline", "alarm"];

export const PRIORITY_META: Record<AlarmPriority, string> = {
  High: "bg-red-50 text-red-700 border-red-200",
  Medium: "bg-orange-50 text-orange-700 border-orange-200",
  Info: "bg-electric-50 text-electric-700 border-electric-100",
};
