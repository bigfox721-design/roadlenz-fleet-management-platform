import type { ReactNode } from "react";
import { Play } from "lucide-react";
import { alertRows, deviceFacts, gpsFacts, mediaRows, overviewFacts, sdCardInfo, tripRows, type KV, type MediaRow } from "@/data/vehicleDetails";
import type { Vehicle } from "@/types/fleet";
import { PriorityBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

export const VEHICLE_TABS = [
  { value: "overview", label: "Overview" },
  { value: "device", label: "Device Info" },
  { value: "gps", label: "GPS Details" },
  { value: "sd", label: "SD Card" },
  { value: "trips", label: "Trip Details" },
  { value: "alerts", label: "Alerts" },
  { value: "media", label: "Media Files" },
] as const;

export type VehicleTabValue = (typeof VEHICLE_TABS)[number]["value"];

function KvGrid({ items }: { items: KV[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 xl:grid-cols-4">
      {items.map((it) => (
        <div key={it.label} className="min-w-0 max-w-[340px] border-b border-navy-100 pb-1">
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">{it.label}</dt>
          <dd className="truncate text-xs font-medium tabular-nums text-navy-900">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DataTable({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (rows.length === 0) {
    return <p className="py-2 text-center text-xs text-navy-500">{empty}</p>;
  }
  return (
    <div className="w-full overflow-x-auto"><table className="w-full min-w-[780px] text-sm">
      <thead>
        <tr className="text-left text-xs font-semibold uppercase tracking-wide text-navy-500">
          {head.map((h) => (
            <th key={h} className="border-b border-navy-200 px-2 py-1 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="hover:bg-navy-50">
            {r.map((cell, j) => (
              <td key={j} className="border-b border-navy-100 px-2 py-1 tabular-nums text-navy-800">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

function ProgressRow({ label, value, pct, tone }: { label: string; value: string; pct: number; tone: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-navy-600">{label}</span>
        <span className="font-semibold tabular-nums text-navy-900">
          {value} <span className="font-normal text-navy-500">({pct}%)</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-navy-100">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function SdCardTab({ vehicle }: { vehicle: Vehicle }) {
  const sd = sdCardInfo(vehicle);
  const rows: KV[] = [
    { label: "Card Inserted", value: sd.inserted ? "Yes" : "No" },
    { label: "Recording", value: sd.recording ? "ON" : "OFF" },
    { label: "Capacity", value: `${sd.capacityGb} GB` },
    { label: "Health", value: sd.health },
    { label: "File System", value: sd.fileSystem },
    { label: "Retention", value: `${sd.retentionDays} days loop` },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_1.1fr]">
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
        {rows.map((r) => (
          <div key={r.label} className="border-b border-navy-100 pb-1.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-navy-500">{r.label}</dt>
            <dd className={cn("text-xs font-semibold text-navy-900", r.value === "ON" && "text-green-700", r.value === "Yes" && "text-green-700")}>{r.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col justify-center gap-3">
        <ProgressRow label={`Used ${sd.usedGb} GB`} value={`${sd.usedGb} GB`} pct={sd.usedPct} tone="bg-electric-500" />
        <ProgressRow label={`Available ${sd.availableGb} GB`} value={`${sd.availableGb} GB`} pct={sd.availablePct} tone="bg-st-online" />
        <p className="text-xs text-navy-500">
          Used {sd.usedGb} GB of {sd.capacityGb} GB ({sd.usedPct}%) · Available {sd.availableGb} GB ({sd.availablePct}%)
        </p>
      </div>
    </div>
  );
}

export function VehicleTabBody({
  tab,
  vehicle,
  onPlayMedia,
}: {
  tab: VehicleTabValue;
  vehicle: Vehicle;
  onPlayMedia: (row: MediaRow) => void;
}) {
  switch (tab) {
    case "overview":
      return <KvGrid items={overviewFacts(vehicle)} />;
    case "device":
      return <KvGrid items={deviceFacts(vehicle)} />;
    case "gps":
      return <KvGrid items={gpsFacts(vehicle)} />;
    case "sd":
      return <SdCardTab vehicle={vehicle} />;
    case "trips": {
      const trips = tripRows(vehicle);
      return (
        <DataTable
          head={["Trip ID", "Start", "End", "From", "To", "Distance", "Duration", "Max Speed"]}
          rows={trips.map((t) => [t.id, t.start, t.end, t.from, t.to, `${t.distanceKm} km`, t.duration, `${t.maxSpeed} km/h`])}
          empty="No trips today · device offline."
        />
      );
    }
    case "alerts": {
      const alerts = alertRows(vehicle);
      return (
        <DataTable
          head={["Time", "Alert Type", "Priority", "Location", "Status"]}
          rows={alerts.map((a) => [
            a.time,
            a.type,
            <PriorityBadge key="p" priority={a.priority} />,
            a.location,
            <span key="s" className={a.status === "Open" ? "font-semibold text-red-600" : "text-navy-600"}>{a.status}</span>,
          ])}
          empty="No alerts in the last 24 hours."
        />
      );
    }
    case "media": {
      const media = mediaRows(vehicle);
      return (
        <DataTable
          head={["Clip ID", "Channel", "Start", "Duration", "Type", "Size", ""]}
          rows={media.map((m) => [
            m.id,
            m.channel,
            m.start,
            m.duration,
            m.type,
            m.size,
            <Button key="play" variant="outline" size="xs" onClick={() => onPlayMedia(m)}>
              <Play /> Play
            </Button>,
          ])}
          empty="No media files stored for this device."
        />
      );
    }
  }
}
