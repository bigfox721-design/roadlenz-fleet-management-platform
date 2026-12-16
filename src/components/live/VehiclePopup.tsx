import { useMemo, type ReactNode } from "react";
import {
  X,
  History,
  Navigation,
  PlayCircle,
  Send,
  Video,
  type LucideIcon,
} from "lucide-react";
import { compass, fmtDateTime } from "@/lib/format";
import type { Vehicle } from "@/types/fleet";
import { STATUS_META } from "@/lib/status";
import { cn } from "@/utils/cn";

/**
 * Selected-vehicle popup: a traditional GPS-tracking information box.
 *
 * A solid navy header carries the registration, status and utility actions, and
 * a translucent body lists the vehicle's live values in aligned label/value
 * rows (two columns where they fit). All values come from the same `Vehicle`
 * record the rest of the workspace uses, and every action reuses the existing
 * page handler.
 */
export interface VehiclePopupProps {
  vehicle: Vehicle;
  trackOn: boolean;
  historyOn: boolean;
  onClose: () => void;
  onLiveVideo: () => void;
  onPlayback: () => void;
  onToggleTrack: () => void;
  onToggleHistory: () => void;
  onSendCommand: () => void;
}

interface DetailRowProps {
  label: string;
  children: ReactNode;
}

function DetailRow({ label, children }: DetailRowProps) {
  return (
    <div className="flex min-w-0 items-baseline gap-1 py-[3px]">
      <dt className="w-[68px] shrink-0 text-[10px] font-medium leading-4 text-navy-500">{label}</dt>
      <dd className="min-w-0 truncate text-[11px] font-semibold leading-4 text-navy-900">{children}</dd>
    </div>
  );
}

/** Small square icon button used in the popup footer. */
function ActionIcon({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded px-1 py-1 text-[10px] leading-3 transition-colors",
        active ? "bg-electric-50 text-electric-700" : "text-navy-600 hover:bg-navy-50 hover:text-electric-700"
      )}
    >
      <Icon className="size-3.5" />
      <span className="truncate">{label}</span>
    </button>
  );
}

export function VehiclePopup({
  vehicle: v,
  trackOn,
  historyOn,
  onClose,
  onLiveVideo,
  onPlayback,
  onToggleTrack,
  onToggleHistory,
  onSendCommand,
}: VehiclePopupProps) {
  const status = STATUS_META[v.status];

  /* Direction of travel, derived from the existing heading field. */
  const direction = useMemo(() => {
    const c = compass(v.heading);
    const words: Record<string, string> = {
      N: "North", NNE: "North-North East", NE: "North East", ENE: "East-North East",
      E: "East", ESE: "East-South East", SE: "South East", SSE: "South-South East",
      S: "South", SSW: "South-South West", SW: "South West", WSW: "West-South West",
      W: "West", WNW: "West-North West", NW: "North West", NNW: "North-North West",
    };
    return words[c] ?? c;
  }, [v.heading]);

  const deviceLabel = `${v.deviceNo}${v.status === "offline" ? " (Offline)" : ""}`;

  return (
    <div
      className="pointer-events-auto relative w-[min(380px,calc(100vw-56px))] overflow-hidden rounded-md border border-navy-300 bg-white shadow-[0_8px_20px_-10px_rgba(11,31,58,0.5)]"
      role="dialog"
      aria-label={`Vehicle information for ${v.plate}`}
    >
      {/* Header strip */}
      <div className="flex h-9 items-center gap-2 bg-navy-800 px-3 text-white">
        <span className="truncate text-sm font-bold tracking-wide">{v.plate}</span>
        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-white/90">
          <span className="size-1.5 rounded-full" style={{ backgroundColor: status.hex }} />
          {status.label}
        </span>
        <button
          type="button"
          onClick={onClose}
          title="Close"
          aria-label="Close vehicle information"
          className="ml-auto flex size-7 shrink-0 items-center justify-center rounded text-white/85 hover:bg-white/15 hover:text-white"
        ><X className="size-4" /></button>
      </div>

      {/* Information body */}
      <div className="px-2.5 py-1.5">
        <dl className="grid grid-cols-2 gap-x-2">
          <DetailRow label="Co. Name">{v.company}</DetailRow>
          <DetailRow label="Drive Speed">{Math.round(v.speed)} KM / H</DetailRow>

          <DetailRow label="GPS Time">{fmtDateTime(v.gpsTime)}</DetailRow>
          <DetailRow label="Device No">{deviceLabel}</DetailRow>

          <DetailRow label="Driving Dirn.">{direction}</DetailRow>
          <DetailRow label="Vehicle Status">{status.label}</DetailRow>

          <DetailRow label="Vehicle Loc.">
            {v.location}, Chennai
          </DetailRow>
          <DetailRow label="Last Updated">{fmtDateTime(v.lastSeen)}</DetailRow>

          <DetailRow label="Ignition">{v.ignition ? "ON" : "OFF"}</DetailRow>
          <DetailRow label="Fuel">{v.fuel}%</DetailRow>
        </dl>
      </div>

      {/* Action icons */}
      <div className="flex items-stretch gap-0.5 border-t border-navy-200 bg-white px-1.5 py-1">
        <ActionIcon icon={Video} label="Live Video" onClick={onLiveVideo} />
        <ActionIcon icon={PlayCircle} label="Playback" onClick={onPlayback} />
        <ActionIcon icon={Navigation} label="Track Vehicle" active={trackOn} onClick={onToggleTrack} />
        <ActionIcon icon={History} label="Location History" active={historyOn} onClick={onToggleHistory} />
        <ActionIcon icon={Send} label="Send Command" onClick={onSendCommand} />
      </div>
    </div>
  );
}
