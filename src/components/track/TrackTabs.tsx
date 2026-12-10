import type { ReactNode } from "react";
import { CalendarDays, Clock, Flag, Gauge, MapPin, PauseCircle, Route } from "lucide-react";
import { fmtDateTime, fmtTime } from "@/lib/format";
import type { TrackHistory } from "@/data/trackHistory";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/utils/cn";

export const TRACK_TABS = [
  { value: "summary", label: "Trip Summary" },
  { value: "journeys", label: "Journey Details" },
  { value: "stops", label: "Stop Details" },
  { value: "speed", label: "Speed Report" },
  { value: "gps", label: "GPS Data" },
] as const;

export type TrackTabValue = (typeof TRACK_TABS)[number]["value"];

export const fmtDuration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} m` : `${m} m`;
};

function Cell({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5 border-navy-100 px-3 py-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-electric-500" />
      <div className="min-w-0">
        <div className="text-[10px] font-medium uppercase tracking-wide text-navy-500">{label}</div>
        <div className="truncate text-sm font-semibold tabular-nums text-navy-900">{value}</div>
      </div>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (rows.length === 0) return <p className="py-8 text-center text-xs text-navy-500">{empty}</p>;
  return (
    <div className="h-full max-h-full overflow-auto scroll-thin">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-white">
          <tr className="border-b border-navy-200 text-left text-[10px] font-semibold uppercase tracking-wide text-navy-500">
            {head.map((h) => (
              <th key={h} className="whitespace-nowrap px-3 py-1.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-100">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-navy-50">
              {r.map((c, j) => (
                <td key={j} className="whitespace-nowrap px-3 py-1.5 tabular-nums text-navy-800">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Bottom tabbed information section of the Track module. */
export function TrackTabs({ history }: { history: TrackHistory }) {
  const overspeed = history.records.filter((r) => r.speed > 60);

  return (
    <Tabs defaultValue="summary" className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center border-b border-navy-200 px-3">
        <TabsList className="border-b-0">
          {TRACK_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-9">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <span className="ml-auto text-[11px] text-navy-500">
          {history.records.length} GPS records · {history.journeys.length} journey{history.journeys.length === 1 ? "" : "s"}
        </span>
      </div>

      <TabsContent
        value="summary"
        className="min-h-0 flex-1 overflow-y-auto scroll-thin px-3 py-2 focus-visible:outline-none"
      >
        <div className="grid grid-cols-3 gap-x-2 divide-x divide-navy-100">
          <div className="space-y-0">
            <Cell icon={CalendarDays} label="Trip Start Time" value={fmtDateTime(new Date(history.startMs).toISOString())} />
            <Cell icon={Flag} label="Trip End Time" value={fmtDateTime(new Date(history.endMs).toISOString())} />
          </div>
          <div>
            <Cell icon={MapPin} label="Total Distance" value={`${history.distanceKm} km`} />
            <Cell icon={Route} label="Driving Duration" value={fmtDuration(history.drivingMin)} />
          </div>
          <div>
            <Cell icon={PauseCircle} label="Stoppage Duration" value={fmtDuration(history.stoppageMin)} />
            <Cell icon={Gauge} label="Average Speed" value={`${history.avgSpeed} km/h`} />
          </div>
        </div>
        <div className="mt-1 grid grid-cols-3 gap-x-2 divide-x divide-navy-100 border-t border-navy-100">
          <Cell icon={Gauge} label="Maximum Speed" value={`${history.maxSpeed} km/h`} />
          <Cell icon={Clock} label="Total Stops" value={history.stops.length} />
          <Cell icon={Clock} label="GPS Gaps" value={history.gpsGaps} />
        </div>
      </TabsContent>

      <TabsContent value="journeys" className="min-h-0 flex-1 overflow-y-auto scroll-thin focus-visible:outline-none">
        <Table
          head={["Journey", "Start Location", "End Location", "Start", "End", "Distance", "Duration", "Max Speed"]}
          rows={history.journeys.map((j) => [
            j.id,
            j.from,
            j.to,
            fmtTime(new Date(j.startMs).toISOString()),
            fmtTime(new Date(j.endMs).toISOString()),
            `${j.distanceKm} km`,
            fmtDuration(j.durationMin),
            `${j.maxSpeed} km/h`,
          ])}
          empty="No journeys recorded for this vehicle."
        />
      </TabsContent>

      <TabsContent value="stops" className="min-h-0 flex-1 overflow-y-auto scroll-thin focus-visible:outline-none">
        <Table
          head={["#", "Parking Location", "Arrival", "Departure", "Stoppage"]}
          rows={history.stops.map((s, i) => [
            i + 1,
            s.location,
            fmtTime(new Date(s.arriveMs).toISOString()),
            fmtTime(new Date(s.departMs).toISOString()),
            fmtDuration(s.durationMin),
          ])}
          empty="No stoppages recorded on this journey."
        />
      </TabsContent>

      <TabsContent value="speed" className="min-h-0 flex-1 overflow-y-auto scroll-thin focus-visible:outline-none">
        <Table
          head={["Time", "Speed", "Limit", "Status", "Location"]}
          rows={overspeed.map((r) => [
            fmtTime(new Date(r.t).toISOString()),
            `${Math.round(r.speed)} km/h`,
            "60 km/h",
            <span key="s" className="font-semibold text-red-600">
              Overspeed
            </span>,
            `${r.lat.toFixed(4)}, ${r.lng.toFixed(4)}`,
          ])}
          empty="No overspeed events recorded for this journey."
        />
      </TabsContent>

      <TabsContent value="gps" className="min-h-0 flex-1 overflow-y-auto scroll-thin focus-visible:outline-none">
        <Table
          head={["Timestamp", "Latitude", "Longitude", "Speed", "Ignition", "Satellites", "GPS Status"]}
          rows={history.records.map((r) => [
            fmtDateTime(new Date(r.t).toISOString()),
            r.lat.toFixed(5),
            r.lng.toFixed(5),
            `${Math.round(r.speed)} km/h`,
            <span key="i" className={r.ignition ? "text-green-700" : "text-navy-500"}>
              {r.ignition ? "ON" : "OFF"}
            </span>,
            r.satellites,
            <span
              key="g"
              className={cn("font-medium", r.gap ? "text-orange-600" : r.satellites > 0 ? "text-green-700" : "text-navy-500")}
            >
              {r.gap ? "Gap recovered" : r.satellites > 0 ? "Valid fix" : "No fix"}
            </span>,
          ])}
          empty="No GPS records available for this vehicle."
        />
      </TabsContent>
    </Tabs>
  );
}
