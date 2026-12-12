import { Activity, Crosshair, LayoutGrid, MonitorPlay, Radio, Users } from "lucide-react";
import { cn } from "@/utils/cn";
import { QUALITY_META, type StreamQuality } from "@/data/videoStream";
import { isVideoCapable } from "@/data/videoCameras";
import type { ViewingMode } from "@/hooks/useVideoWall";
import type { Vehicle } from "@/types/fleet";

/*
 * VIDEO STATUS BAR
 *
 * Every figure is derived from live application state — the vehicle array, the
 * camera profiles and the panel array — so the bar can never disagree with the
 * rest of the module. It is one fixed-height row: overflow is clipped rather than
 * scrolled, so it can never grow.
 */

interface Props {
  selectedVehicles: number;
  onlineVideoCapable: number;
  activePanels: number;
  totalSlots: number;
  quality: StreamQuality;
  playingPanels: number;
  assignedPanels: number;
  gatewayConnected: boolean;
  vehicles?: Vehicle[];
  mode?: ViewingMode;
  /** Timestamp of the most recent telemetry tick from the fleet feed. */
  lastUpdated?: Date;
}

export function VideoStatusBar({
  selectedVehicles,
  onlineVideoCapable,
  activePanels,
  totalSlots,
  quality,
  playingPanels,
  assignedPanels,
  gatewayConnected,
  vehicles,
  mode,
  lastUpdated,
}: Props) {
  const fleet = vehicles ?? [];
  const count = (pred: (v: Vehicle) => boolean) => fleet.filter(pred).length;

  const total = fleet.length;
  const online = count((v) => v.status === "online" || v.status === "driving" || v.status === "alarm");
  const driving = count((v) => v.status === "driving");
  const parking = count((v) => v.status === "parked");
  const offline = count((v) => v.status === "offline");
  const alarm = count((v) => v.status === "alarm");
  const capable = count((v) => isVideoCapable(v));

  return (
    <div className="flex h-6 shrink-0 items-center gap-2.5 overflow-hidden whitespace-nowrap border-t border-navy-200 bg-white px-2 text-[10px] text-navy-600">
      {fleet.length > 0 && (
        <>
          <Stat label="Total" value={total} />
          <Stat label="Online" value={online} tone="green" />
          <Stat label="Driving" value={driving} tone="blue" />
          <Stat label="Parking" value={parking} />
          <Stat label="Offline" value={offline} tone="muted" />
          <Stat label="Alarm" value={alarm} tone="red" />
          <Stat icon={<Radio />} label="Video-capable" value={capable} />
          <span className="h-3 w-px bg-navy-200" />
        </>
      )}
      <Stat icon={<Users />} label="Selected" value={selectedVehicles} />
      <Stat icon={<Radio />} label="Video-capable online" value={onlineVideoCapable} tone="green" />
      <Stat icon={<LayoutGrid />} label="Active panels" value={`${activePanels}/${totalSlots}`} />
      <Stat icon={<MonitorPlay />} label="Stream" value={QUALITY_META[quality].label} />
      {mode && (
        <span className="flex items-center gap-1">
          <span className="text-navy-400 [&_svg]:size-3">
            <Crosshair />
          </span>
          <span className="text-navy-500">Mode</span>
          <span className="font-semibold text-navy-900">
            {mode === "camera" ? "Camera" : mode === "map" ? "Map" : "Camera + Map"}
          </span>
        </span>
      )}
      {lastUpdated && (
        <span className="flex shrink-0 items-center gap-1">
          <span className="text-navy-500">Updated</span>
          <span className="font-semibold tabular-nums text-navy-900">
            {lastUpdated.toLocaleTimeString("en-GB", { hour12: false })}
          </span>
        </span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
        <Activity className="size-3 shrink-0" />
        <span className="uppercase tracking-wide text-navy-500">Video gateway</span>
        <span className={cn("flex items-center gap-1 font-semibold", gatewayConnected ? "text-green-700" : "text-orange-600")}>
          <span className={cn("size-1.5 rounded-full", gatewayConnected ? "bg-st-online" : "bg-st-parked")} />
          {gatewayConnected ? `${playingPanels}/${assignedPanels} streaming` : "demo mode · no source"}
        </span>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  tone,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string | number;
  tone?: "green" | "blue" | "red" | "muted";
}) {
  const toneClass =
    tone === "green"
      ? "text-green-700"
      : tone === "blue"
        ? "text-electric-700"
        : tone === "red"
          ? "text-red-600"
          : tone === "muted"
            ? "text-slate-500"
            : "text-navy-900";
  return (
    <span className="flex shrink-0 items-center gap-1">
      {icon && <span className="text-navy-400 [&_svg]:size-3">{icon}</span>}
      <span className="text-navy-500">{label}</span>
      <span className={cn("font-semibold tabular-nums", toneClass)}>{value}</span>
    </span>
  );
}
