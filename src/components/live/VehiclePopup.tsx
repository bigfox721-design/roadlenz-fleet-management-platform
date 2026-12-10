import type { ReactNode } from "react";
import {
  Clock,
  Crosshair,
  Fuel,
  Gauge,
  History,
  MapPin,
  PlayCircle,
  Power,
  Send,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { fmtDateTime, fmtDec } from "@/lib/format";
import type { Vehicle } from "@/types/fleet";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TruckThumbnail } from "@/components/common/TruckThumbnail";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

/**
 * Compact floating card shown on the map for the selected vehicle.
 *
 * Sized to stay out of the way of neighbouring markers (~420 × 222 px). Every
 * value comes from the same `Vehicle` record the rest of the workspace uses and
 * the actions reuse the existing page handlers.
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

/** One label/value pair in the two-column information grid. */
function Field({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-xs text-navy-800">
      <Icon className="size-3.5 shrink-0 text-navy-500" />
      <span className="shrink-0 text-navy-500">{label}</span>
      <span className="truncate font-semibold tabular-nums">{children}</span>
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
      className="pointer-events-auto relative flex w-[420px] flex-col rounded-md border border-navy-200 bg-white shadow-[0_10px_24px_-12px_rgba(11,31,58,0.4)]"
      role="dialog"
      aria-label={`Vehicle information for ${v.plate}`}
    >
      {/* Header: thumbnail · registration · status · driver/type · close */}
      <div className="flex items-center gap-2.5 px-3 pb-2 pt-2.5">
        <div className="h-[38px] w-[58px] shrink-0 overflow-hidden rounded border border-navy-200 bg-navy-50">
          <TruckThumbnail className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[15px] font-bold leading-5 tracking-tight text-navy-900">{v.plate}</span>
            <StatusBadge status={v.status} />
          </div>
          <p className="truncate text-[11px] leading-4 text-navy-600">
            {v.type} · Driver: {v.driver}
          </p>
        </div>
        <button
          type="button"
          onClick={onSendCommand}
          aria-label={`Send command to ${v.plate}`}
          title="Send command"
          className="shrink-0 rounded p-1 text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-900"
        >
          <Send className="size-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close vehicle information"
          title="Close"
          className="-mr-1 shrink-0 rounded p-1 text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-900"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Two-column information grid */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-navy-100 px-3 py-2">
        <Field icon={MapPin} label="Location">
          {v.location}, Chennai
        </Field>
        <Field icon={Power} label="Ignition">
          <span className={v.ignition ? "text-green-700" : "text-navy-600"}>{v.ignition ? "ON" : "OFF"}</span>
        </Field>
        <Field icon={Gauge} label="Speed">
          {Math.round(v.speed)} km/h
        </Field>
        <Field icon={Fuel} label="Fuel">
          <span className="flex items-center gap-1.5">
            <span className="h-1 w-8 shrink-0 overflow-hidden rounded-full bg-navy-200">
              <span className="block h-full rounded-full bg-electric-500" style={{ width: `${v.fuel}%` }} />
            </span>
            {v.fuel}%
          </span>
        </Field>
        <Field icon={Crosshair} label="Odometer">
          {fmtDec(v.odometer)} km
        </Field>
        <Field icon={Video} label="Camera">
          {v.cameras.join(" | ")}
        </Field>
      </div>

      {/* Last updated */}
      <div className="flex items-center gap-1.5 border-t border-navy-100 px-3 py-1.5 text-[11px] text-navy-500">
        <Clock className="size-3.5 shrink-0" />
        <span>
          Last Updated: <span className="font-medium tabular-nums text-navy-700">{fmtDateTime(v.gpsTime)}</span>
        </span>
      </div>

      {/* Compact actions in a single row */}
      <div className="flex items-center gap-1 border-t border-navy-100 bg-navy-50/60 p-1.5">
        <Button size="xs" onClick={onLiveVideo} className="flex-1 px-1">
          <Video /> Live Video
        </Button>
        <Button size="xs" variant="outline" onClick={onPlayback} className="flex-1 bg-white px-1">
          <PlayCircle /> Playback
        </Button>
        <Button
          size="xs"
          variant={trackOn ? "default" : "outline"}
          onClick={onToggleTrack}
          aria-pressed={trackOn}
          className={cn("flex-1 px-1", !trackOn && "bg-white")}
        >
          <Crosshair /> {trackOn ? "Tracking" : "Track"}
        </Button>
        <Button
          size="xs"
          variant={historyOn ? "default" : "outline"}
          onClick={onToggleHistory}
          aria-pressed={historyOn}
          className={cn("flex-1 px-1", !historyOn && "bg-white")}
        >
          <History /> History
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
