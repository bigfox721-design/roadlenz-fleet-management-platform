import { useMemo, type ReactNode } from "react";
import {
  CircleX,
  Crosshair,
  History,
  MapPin,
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
    <div className="flex min-w-0 items-baseline gap-2 py-[4px]">
      <dt className="w-[86px] shrink-0 text-[11px] font-medium leading-4 text-electric-600">{label}</dt>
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
        "flex size-7 shrink-0 items-center justify-center rounded-sm border transition-colors",
        active
          ? "border-electric-500 bg-electric-500 text-white"
          : "border-navy-200 bg-white text-electric-600 hover:border-electric-300 hover:bg-electric-50"
      )}
    >
      <Icon className="size-4" />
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
      className="pointer-events-auto relative w-[492px] overflow-hidden rounded-md border border-navy-300 shadow-[0_10px_26px_-10px_rgba(11,31,58,0.55)]"
      role="dialog"
      aria-label={`Vehicle information for ${v.plate}`}
    >
      {/* Header strip */}
      <div className="flex h-9 items-center gap-2 bg-navy-800 px-3 text-white">
        <span className="truncate text-[13px] font-bold tracking-wide">{v.plate}</span>
        <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-white/90">
          <span className="size-1.5 rounded-full" style={{ backgroundColor: status.hex }} />
          {status.label}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onLiveVideo}
            title="Live video"
            aria-label="Live video"
            className="flex size-6 items-center justify-center rounded-sm text-white/85 hover:bg-white/15 hover:text-white"
          >
            <Video className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onSendCommand}
            title="Send command"
            aria-label="Send command"
            className="flex size-6 items-center justify-center rounded-sm text-white/85 hover:bg-white/15 hover:text-white"
          >
            <Send className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close vehicle information"
            className="flex size-6 items-center justify-center rounded-sm text-white/85 hover:bg-white/15 hover:text-white"
          >
            <CircleX className="size-4" />
          </button>
        </span>
      </div>

      {/* Information body */}
      <div className="bg-white/86 px-3 py-2 backdrop-blur-[1px]">
        <dl className="grid grid-cols-2 gap-x-4">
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
      <div className="flex items-center gap-1.5 border-t border-navy-200 bg-white/92 px-3 py-2">
        <ActionIcon icon={Video} label="Live Video" onClick={onLiveVideo} />
        <ActionIcon icon={PlayCircle} label="Playback" onClick={onPlayback} />
        <ActionIcon icon={Navigation} label="Track Vehicle" active={trackOn} onClick={onToggleTrack} />
        <ActionIcon icon={History} label="Location History" active={historyOn} onClick={onToggleHistory} />
        <ActionIcon icon={Send} label="Send Command" onClick={onSendCommand} />
        <span className="ml-auto flex items-center gap-1 pr-0.5 text-[10px] text-navy-500">
          <MapPin className="size-3" />
          <Crosshair className="size-3" />
          <span className="tabular-nums">{v.satellites} sats</span>
        </span>
      </div>
    </div>
  );
}
