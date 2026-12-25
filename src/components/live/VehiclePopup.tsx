import type { ReactNode } from "react";
import {
  Camera,
  Clock,
  Compass,
  Crosshair,
  Fuel,
  Gauge,
  History,
  MapPin,
  PlayCircle,
  Power,
  Satellite,
  Send,
  Signal,
  Video,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";
import { compass, fmtDateTime, fmtDec } from "@/lib/format";
import type { Vehicle } from "@/types/fleet";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TruckThumbnail } from "@/components/common/TruckThumbnail";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

/**
 * Compact floating card shown on the map for the selected vehicle.
 * Every value comes from the same `Vehicle` record the rest of the workspace
 * uses; the actions reuse the existing page handlers.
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

function MetaCell({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-x-1.5 py-0.5 text-[10px] leading-[14px]">
      <span className="flex min-w-0 items-center gap-1 whitespace-nowrap text-navy-500">
        <Icon aria-hidden="true" className="size-3 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <span className="min-w-0 whitespace-normal [overflow-wrap:anywhere] font-medium tabular-nums text-navy-800">{children}</span>
    </div>
  );
}

function StatCell({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 px-1.5 py-1">
      <Icon aria-hidden="true" className="size-3 shrink-0 text-navy-500" />
      <span className="min-w-0 truncate text-[9px] font-medium text-navy-500">{label}</span>
      <span className="ml-auto min-w-0 whitespace-normal text-right [overflow-wrap:anywhere] text-[10px] font-semibold text-navy-900">{children}</span>
    </div>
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
  return (
    <div
      className="pointer-events-auto relative flex w-[min(330px,calc(100cqw-24px))] min-w-0 flex-col overflow-hidden rounded-md border border-navy-200 bg-white shadow-[0_5px_16px_-6px_rgba(11,31,58,0.28)]"
      role="dialog"
      aria-label={`Vehicle information for ${v.plate}`}
    >
      {/* Header: image · registration · status · close */}
      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <div className="h-8 w-11 shrink-0 overflow-hidden rounded border border-navy-200 bg-navy-50">
          <TruckThumbnail className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 truncate text-[13px] font-bold leading-4 tracking-tight text-navy-900">{v.plate}</span>
            <StatusBadge status={v.status} />
          </div>
          <p className="truncate text-[9px] leading-3 text-navy-800">
            {v.type} · {v.company} · Driver: {v.driver}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close vehicle information"
          title="Close"
          className="-mr-1 -mt-1 shrink-0 rounded p-1 text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-900"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Location · GPS time · speed · heading */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-0 px-2 pb-1">
        <MetaCell icon={Truck} label="Type">{v.type}</MetaCell>
        <MetaCell icon={MapPin} label="Location">{v.location}, Chennai</MetaCell>
        <MetaCell icon={Clock} label="Fix Time">{fmtDateTime(v.gpsTime)}</MetaCell>
        <MetaCell icon={Gauge} label="Speed">{Math.round(v.speed)} km/h</MetaCell>
        <MetaCell icon={Signal} label="Status"><StatusBadge status={v.status} /></MetaCell>
        <MetaCell icon={Compass} label="Heading">{v.heading}° {compass(v.heading)}</MetaCell>
      </div>

      {/* Ignition · satellites · GSM · fuel */}
      <div className="grid grid-cols-2 divide-x divide-y divide-navy-100 border-y border-navy-100 bg-navy-50/40">
        <StatCell icon={Power} label="Ignition">
          <span className={v.ignition ? "text-green-700" : "text-navy-500"}>{v.ignition ? "ON" : "OFF"}</span>
        </StatCell>
        <StatCell icon={Satellite} label="Satellites">
          {v.satellites}
        </StatCell>
        <StatCell icon={Signal} label="GSM">
          <span
            className={cn(
              v.gsm === "Strong" && "text-green-700",
              v.gsm === "Weak" && "text-orange-600",
              v.gsm === "None" && "text-navy-500"
            )}
          >
            {v.gsm}
          </span>
        </StatCell>
        <StatCell icon={Fuel} label="Fuel">
          {v.fuel}%
        </StatCell>
      </div>

      {/* Odometer · camera */}
      <div className="grid grid-cols-2 divide-x divide-navy-100 border-b border-navy-100">
        <StatCell icon={Gauge} label="Odometer">
          {fmtDec(v.odometer)} km
        </StatCell>
        <StatCell icon={Camera} label="Camera">
          {v.cameras.join(" | ")}
        </StatCell>
      </div>

      {/* Existing vehicle actions */}
      <div className="flex items-center gap-1 px-1.5 py-1.5">
        <Button size="icon" aria-label="Live Video" title="Live Video" onClick={onLiveVideo} className="size-7 shrink-0 p-0">
          <Video className="size-4" />
        </Button>
        <Button size="icon" variant="secondary" aria-label="Playback" title="Playback" onClick={onPlayback} className="size-7 shrink-0 p-0">
          <PlayCircle className="size-4" />
        </Button>
        <Button
          size="icon"
          variant={trackOn ? "default" : "outline"}
          onClick={onToggleTrack}
          aria-label={trackOn ? "Stop tracking vehicle" : "Track Vehicle"}
          title={trackOn ? "Stop tracking vehicle" : "Track Vehicle"}
          aria-pressed={trackOn}
          className="size-7 shrink-0 p-0"
        >
          <Crosshair className="size-4" />
        </Button>
        <Button
          size="icon"
          variant={historyOn ? "default" : "outline"}
          onClick={onToggleHistory}
          aria-label="Location history"
          title="Location history"
          aria-pressed={historyOn}
          className="size-7 shrink-0 p-0"
        >
          <History className="size-4" />
        </Button>
        <Button size="icon" variant="secondary" aria-label="Send Command" title="Send Command" onClick={onSendCommand} className="size-7 shrink-0 p-0">
          <Send className="size-4" />
        </Button>
      </div>

      {/* Map pointer */}
      <span
        aria-hidden="true"
        className="absolute -bottom-[6px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-b border-r border-navy-200 bg-white"
      />
    </div>
  );
}
