import { Activity, LayoutGrid, MonitorPlay, Radio, Users } from "lucide-react";
import { cn } from "@/utils/cn";
import { QUALITY_META, type StreamQuality } from "@/data/videoStream";

/*
 * BOTTOM STATUS BAR
 *
 * Every figure is derived from live application state — the checkboxes, the
 * camera profiles and the panel array — so the bar can never disagree with the
 * rest of the module.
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
}: Props) {
  return (
    <div className="flex h-6 shrink-0 items-center gap-3 border-t border-navy-200 bg-white px-2 text-[10px] text-navy-600">
      <Stat icon={<Users />} label="Selected vehicles" value={selectedVehicles} />
      <Stat icon={<Radio />} label="Video-capable online" value={onlineVideoCapable} tone="green" />
      <Stat icon={<LayoutGrid />} label="Active panels" value={`${activePanels}/${totalSlots}`} />
      <Stat icon={<MonitorPlay />} label="Stream" value={QUALITY_META[quality].label} />
      <div className="ml-auto flex items-center gap-1.5">
        <Activity className="size-3" />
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
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone?: "green";
}) {
  return (
    <span className="flex items-center gap-1">
      <span className="text-navy-400 [&_svg]:size-3">{icon}</span>
      <span className="text-navy-500">{label}</span>
      <span className={cn("font-semibold tabular-nums", tone === "green" ? "text-green-700" : "text-navy-900")}>{value}</span>
    </span>
  );
}
