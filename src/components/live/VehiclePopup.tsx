import type { ReactNode } from "react";
import {
  Camera,
  Clock3,
  Compass,
  Fuel,
  Gauge,
  MapPin,
  Power,
  Satellite,
  Signal,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";
import { compass, fmtDateTime, fmtDec } from "@/lib/format";
import type { Vehicle } from "@/types/fleet";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TruckThumbnail } from "@/components/common/TruckThumbnail";
import { cn } from "@/utils/cn";

/** Compact selected-vehicle information card displayed over the Live Fleet map. */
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

function InfoCell({
  icon: Icon,
  label,
  children,
  className,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col justify-center gap-1 px-2.5 py-2", className)}>
      <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium leading-4 text-navy-500">
        <Icon aria-hidden="true" className="size-3.5 shrink-0 text-navy-700" />
        <span className="truncate">{label}</span>
      </div>
      <div className="min-w-0 break-words text-[12px] font-semibold leading-4 tabular-nums text-navy-900">
        {children}
      </div>
    </div>
  );
}

const STATUS_VALUE: Record<Vehicle["status"], string> = {
  online: "Online",
  driving: "Driving",
  parked: "Parked",
  offline: "Offline",
  alarm: "Alarm",
};

export function VehiclePopup({ vehicle: v, onClose }: VehiclePopupProps) {
  const statusTone = {
    online: "text-emerald-700",
    driving: "text-blue-700",
    parked: "text-amber-700",
    offline: "text-navy-600",
    alarm: "text-red-700",
  }[v.status];

  const cells = [
    { icon: Truck, label: "Type", value: v.type },
    { icon: MapPin, label: "Location", value: `${v.location}, Chennai` },
    { icon: Gauge, label: "Speed", value: `${Math.round(v.speed)} km/h` },
    { icon: Compass, label: "Direction", value: `${v.heading}° ${compass(v.heading)}` },
    { icon: Clock3, label: "Fix Time", value: fmtDateTime(v.gpsTime) },
    { icon: Signal, label: "Status", value: <span className={statusTone}>{STATUS_VALUE[v.status]}</span> },
    { icon: Gauge, label: "Odometer", value: `${fmtDec(v.odometer)} km` },
    { icon: Camera, label: "Camera", value: v.cameras.join(" | ") || "—" },
    { icon: Power, label: "Ignition", value: <span className={v.ignition ? "text-emerald-700" : "text-navy-600"}>{v.ignition ? "ON" : "OFF"}</span> },
    { icon: Satellite, label: "Satellites", value: v.satellites },
    { icon: Fuel, label: "Fuel", value: `${v.fuel}%` },
    { icon: Signal, label: "GSM", value: <span className={v.gsm === "Strong" ? "text-emerald-700" : "text-navy-900"}>{v.gsm}</span> },
  ];

  return (
    <div
      className="pointer-events-auto relative flex w-[min(440px,calc(100cqw-24px))] min-w-0 flex-col overflow-hidden rounded-lg border border-navy-200 bg-white shadow-[0_8px_24px_-8px_rgba(7,20,38,0.38)]"
      role="dialog"
      aria-label={`Vehicle information for ${v.plate}`}
    >
      <header className="flex min-w-0 items-center gap-2.5 bg-navy-900 px-3 py-2.5 text-white">
        <div className="size-12 shrink-0 overflow-hidden rounded-md border border-white/20 bg-white">
          <TruckThumbnail className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate text-[15px] font-semibold leading-5 tracking-tight">{v.plate}</span>
            <StatusBadge status={v.status} className="h-[21px] border-white/20 bg-white/10 text-white [&>span]:bg-current" />
          </div>
          <p className="mt-0.5 truncate text-[11px] leading-4 text-white/80">
            {v.type} · {v.company} · Driver: {v.driver}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close vehicle information"
          title="Close"
          className="-mr-1 -mt-1 shrink-0 rounded p-1.5 text-white/90 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-5" />
        </button>
      </header>

      <div className="grid grid-cols-4 divide-x divide-y divide-navy-200 bg-white">
        {cells.map(({ icon, label, value }, index) => (
          <InfoCell
            key={label}
            icon={icon}
            label={label}
            className={index % 4 === 3 ? "border-r-0" : ""}
          >
            {value}
          </InfoCell>
        ))}
      </div>

      <span
        aria-hidden="true"
        className="absolute -bottom-[6px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-b border-r border-navy-200 bg-white"
      />
    </div>
  );
}
