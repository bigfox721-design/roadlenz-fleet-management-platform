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
    <div className="grid min-w-0 grid-cols-[6.25rem_minmax(0,1fr)] items-start gap-x-3 py-1 text-xs leading-[1.25rem]">
      <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-navy-500">
        <Icon aria-hidden="true" className="size-3.5 shrink-0" />
        <span>{label}</span>
      </span>
      <span className="min-w-0 whitespace-normal [overflow-wrap:anywhere] font-medium tabular-nums text-navy-800">{children}</span>
    </div>
  );
}

function StatCell({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 px-2.5 py-1.5">
      <div className="flex items-center gap-1 text-[10px] font-medium text-navy-500">
        <Icon className="size-3 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-0.5 truncate text-xs font-semibold text-navy-900">{children}</div>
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
      className="pointer-events-auto relative flex w-[min(420px,calc(100cqw-24px))] min-w-0 max-h-[calc(100dvh-32px)] flex-col overflow-y-auto rounded-md border border-navy-200 bg-white shadow-[0_12px_28px_-12px_rgba(11,31,58,0.45)]"
      role="dialog"
      aria-label={`Vehicle information for ${v.plate}`}
    >
      {/* Header: image · registration · status · close */}
      <div className="flex items-start gap-3 p-3 pb-2">
        <div className="h-[62px] w-[96px] shrink-0 overflow-hidden rounded border border-navy-200 bg-navy-50">
          <TruckThumbnail className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 break-words text-base font-bold leading-5 tracking-tight text-navy-900">{v.plate}</span>
            <StatusBadge status={v.status} />
          </div>
          <p className="mt-0.5 truncate text-xs text-navy-800">
            {v.type} · {v.company}
          </p>
          <p className="truncate text-xs text-navy-700">Driver: {v.driver}</p>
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
      <div className="grid grid-cols-1 gap-x-4 px-3 pb-2">
        <MetaCell icon={Truck} label="Type">{v.type}</MetaCell>
        <MetaCell icon={MapPin} label="Location">{v.location}, Chennai</MetaCell>
        <MetaCell icon={Clock} label="Fix Time">{fmtDateTime(v.gpsTime)}</MetaCell>
        <MetaCell icon={Gauge} label="Speed">{Math.round(v.speed)} km/h</MetaCell>
        <MetaCell icon={Signal} label="Status"><StatusBadge status={v.status} /></MetaCell>
        <MetaCell icon={Compass} label="Heading">{v.heading}° {compass(v.heading)}</MetaCell>
      </div>

      {/* Ignition · satellites · GSM · fuel */}
      <div className="grid grid-cols-4 divide-x divide-navy-100 border-y border-navy-100 bg-navy-50/40">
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
      <div className="flex items-center gap-1 p-2">
        <Button size="sm" onClick={onLiveVideo} className="px-2">
          <Video /> Live Video
        </Button>
        <Button size="sm" variant="secondary" onClick={onPlayback} className="px-2">
          <PlayCircle /> Playback
        </Button>
        <Button
          size="sm"
          variant={trackOn ? "default" : "outline"}
          onClick={onToggleTrack}
          aria-pressed={trackOn}
          className="px-2"
        >
          <Crosshair /> {trackOn ? "Tracking" : "Track Vehicle"}
        </Button>
        <Button
          size="sm"
          variant={historyOn ? "default" : "outline"}
          onClick={onToggleHistory}
          aria-pressed={historyOn}
          className="px-2"
        >
          <History /> Location History
        </Button>
        <Button size="sm" variant="secondary" onClick={onSendCommand} className="px-2">
          <Send /> Send Command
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
