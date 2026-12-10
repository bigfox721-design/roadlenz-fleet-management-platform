import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Crosshair, History, PlayCircle, Send, Video } from "lucide-react";
import type { MediaRow } from "@/data/vehicleDetails";
import { compass, fmtDateTime, fmtDec } from "@/lib/format";
import type { Vehicle } from "@/types/fleet";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TruckThumbnail } from "@/components/common/TruckThumbnail";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VEHICLE_TABS, VehicleTabBody } from "@/components/live/VehicleTabs";
import { cn } from "@/utils/cn";

interface VehicleInfoPanelProps {
  vehicle: Vehicle;
  onClose: () => void;
  trackOn: boolean;
  onToggleTrack: () => void;
  historyOn: boolean;
  onToggleHistory: () => void;
  onLiveVideo: () => void;
  onPlayMedia: (row: MediaRow) => void;
  onSendCommand: () => void;
}

function InfoCell({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="truncate text-[10px] font-semibold uppercase tracking-wide text-navy-500">{label}</div>
      <div className="mt-0.5 truncate text-xs font-semibold tabular-nums text-navy-900">{children}</div>
    </div>
  );
}

export function VehicleInfoPanel({
  vehicle: v,
  onClose,
  trackOn,
  onToggleTrack,
  historyOn,
  onToggleHistory,
  onLiveVideo,
  onPlayMedia,
  onSendCommand,
}: VehicleInfoPanelProps) {
  const navigate = useNavigate();

  return (
    <div className="shrink-0 border-t border-navy-200 bg-white shadow-[0_-4px_12px_-8px_rgba(11,31,58,0.25)]">
      {/* Header line */}
      <div className="flex items-center gap-3 border-b border-navy-100 px-3 py-1.5">
        <span className="text-sm font-bold tracking-wide text-navy-900">{v.plate}</span>
        <StatusBadge status={v.status} />
        <span className="truncate text-[11px] text-navy-500">
          {v.type} · {v.company} · Driver {v.driver}
        </span>
        <span className="ml-auto rounded-sm bg-navy-50 px-1.5 py-0.5 text-[10px] font-medium text-navy-500">Simulated GPS · demo data</span>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-navy-600 hover:bg-navy-100 hover:text-navy-900"
          aria-label="Hide vehicle information panel"
        >
          Hide panel <ChevronDown className="size-3.5" />
        </button>
      </div>

      {/* Thumbnail · information grid · actions */}
      <div className="flex items-stretch gap-3 px-3 py-2.5">
        <div className="relative h-[84px] w-[132px] shrink-0 overflow-hidden rounded-md border border-navy-200">
          <TruckThumbnail className="size-full" />
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-7 content-center gap-x-4 gap-y-2.5 border-l border-navy-100 pl-4">
          <InfoCell label="Status">
            <StatusBadge status={v.status} />
          </InfoCell>
          <InfoCell label="Device No.">{v.deviceNo}</InfoCell>
          <InfoCell label="Company">{v.company}</InfoCell>
          <InfoCell label="Location">{v.location}, Chennai</InfoCell>
          <InfoCell label="GPS Time">{fmtDateTime(v.gpsTime)}</InfoCell>
          <InfoCell label="Speed">
            <span className={v.speed > 0 ? "text-electric-700" : undefined}>{Math.round(v.speed)} km/h</span>
          </InfoCell>
          <InfoCell label="Heading">
            {v.heading}° {compass(v.heading)}
          </InfoCell>

          <InfoCell label="Ignition">
            <span className={v.ignition ? "text-green-700" : "text-navy-500"}>{v.ignition ? "ON" : "OFF"}</span>
          </InfoCell>
          <InfoCell label="Satellites">{v.satellites}</InfoCell>
          <InfoCell label="GSM Signal">
            <span className={v.gsm === "Strong" ? "text-green-700" : v.gsm === "Weak" ? "text-orange-600" : v.gsm === "None" ? "text-navy-500" : undefined}>{v.gsm}</span>
          </InfoCell>
          <InfoCell label="Odometer">{fmtDec(v.odometer)} km</InfoCell>
          <InfoCell label="Fuel">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-10 overflow-hidden rounded-full bg-navy-100">
                <span className="block h-full rounded-full bg-electric-500" style={{ width: `${v.fuel}%` }} />
              </span>
              {v.fuel}%
            </span>
          </InfoCell>
          <InfoCell label="Camera">{v.cameras.join(" | ")}</InfoCell>
        </div>

        {/* Vehicle actions */}
        <div className="flex w-[172px] shrink-0 flex-col justify-center gap-1 border-l border-navy-100 pl-3">
          <Button variant="outline" size="sm" className="justify-start" onClick={onLiveVideo}>
            <Video /> Live Video
          </Button>
          <Button variant="outline" size="sm" className="justify-start" onClick={() => navigate(`/playback?plate=${v.plate}`)}>
            <PlayCircle /> Playback
          </Button>
          <Button variant={trackOn ? "default" : "outline"} size="sm" className="justify-start" onClick={onToggleTrack} aria-pressed={trackOn}>
            <Crosshair /> {trackOn ? "Tracking: ON" : "Track Vehicle"}
          </Button>
          <Button variant={historyOn ? "default" : "outline"} size="sm" className="justify-start" onClick={onToggleHistory} aria-pressed={historyOn}>
            <History /> {historyOn ? "Hide History" : "Location History"}
          </Button>
          <Button variant="secondary" size="sm" className="justify-start" onClick={onSendCommand}>
            <Send /> Send Command
          </Button>
        </div>
      </div>

      {/* Information tabs */}
      <Tabs defaultValue="overview" className="border-t border-navy-100">
        <div className="flex items-center justify-between px-3">
          <TabsList className="border-b-0">
            {VEHICLE_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <span className="text-[10px] text-navy-400">Last sync {fmtDateTime(v.lastSeen)}</span>
        </div>
        {VEHICLE_TABS.map((t) => (
          <TabsContent key={t.value} value={t.value} className="scroll-thin h-[120px] overflow-y-auto border-t border-navy-100 px-3 py-2.5 focus-visible:outline-none">
            <VehicleTabBody tab={t.value} vehicle={v} onPlayMedia={onPlayMedia} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
