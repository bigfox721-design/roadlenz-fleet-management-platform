import { useMemo, useState } from "react";
import { Download, FolderOpen, Search } from "lucide-react";
import { searchMedia, type MediaFileRecord, type MediaQuery } from "@/data/videoDemo";
import { CAMERA_IDS, videoProfile, type CameraId } from "@/data/videoCameras";
import type { Vehicle } from "@/types/fleet";
import type { VehicleScope } from "@/data/videoSelection";
import { Input, Select } from "@/components/ui/input";

/*
 * MEDIA FILES TAB
 *
 * The vehicle and channel selectors are driven by the shared selection scope, so
 * the tab can only ever query the vehicle that is actually selected — and it
 * lists only that vehicle's own camera channels.
 *
 * There is no file storage service, so `searchMedia` returns an explicit empty
 * state rather than fabricated recordings, and download stays disabled.
 */

export function MediaFiles({
  vehicles,
  scope,
}: {
  vehicles: Vehicle[];
  scope: VehicleScope;
}) {
  const vehicle = vehicles[0];
  const profile = vehicle ? videoProfile(vehicle) : null;
  const [channel, setChannel] = useState<CameraId | "all">("all");
  const [range, setRange] = useState({ date: "", startTime: "00:00", endTime: "23:59" });
  const [result, setResult] = useState<{ files: MediaFileRecord[]; available: boolean; reason: string } | null>(null);

  const query: MediaQuery | null = vehicle
    ? { plate: vehicle.plate, channel, date: range.date, startTime: range.startTime, endTime: range.endTime }
    : null;

  const channels = useMemo(() => profile?.channels.map((c) => c.id) ?? [], [profile]);

  /* A change of selected vehicle invalidates a previous result set. */
  const plateKey = vehicle?.plate ?? "";
  const [lastPlate, setLastPlate] = useState(plateKey);
  if (lastPlate !== plateKey) {
    setLastPlate(plateKey);
    setResult(null);
    setChannel("all");
  }

  if (scope.plates.length === 0 || !vehicle) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
        <FolderOpen className="size-6 text-navy-300" />
        <p className="text-[11px] font-semibold text-navy-700">Select a vehicle to view media files.</p>
        <p className="max-w-[520px] text-[10.5px] leading-4 text-navy-500">
          Recordings are listed per vehicle and per camera channel.
        </p>
      </div>
    );
  }

  if (scope.multi) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
        <FolderOpen className="size-6 text-navy-300" />
        <p className="text-[11px] font-semibold text-navy-700">{scope.plates.length} vehicles selected</p>
        <p className="max-w-[520px] text-[10.5px] leading-4 text-navy-500">
          Media files are queried one vehicle at a time. Select a single vehicle in the navigator to search its
          recordings.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Query bar — vehicle is the scope, not a free choice. */}
      <div className="flex shrink-0 flex-wrap items-end gap-1.5 border-b border-navy-100 px-2 py-1.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">Vehicle</span>
          <span className="flex h-6 items-center rounded-sm border border-navy-200 bg-navy-50 px-1.5 text-[10.5px] font-semibold text-navy-800">
            {vehicle.plate}
          </span>
        </div>
        <label className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">Channel</span>
          <Select
            value={channel}
            onChange={(e) => setChannel(e.target.value as CameraId | "all")}
            aria-label="Media channel"
            className="h-6 w-[96px] text-[10.5px]"
          >
            <option value="all">All ({channels.length})</option>
            {(channels.length ? channels : CAMERA_IDS.slice(0, 0)).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">Date</span>
          <Input
            type="date"
            value={range.date}
            onChange={(e) => setRange((r) => ({ ...r, date: e.target.value }))}
            aria-label="Media date"
            className="h-6 w-[118px] text-[10.5px]"
          />
        </label>
        <label className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">Start</span>
          <Input
            type="time"
            value={range.startTime}
            onChange={(e) => setRange((r) => ({ ...r, startTime: e.target.value }))}
            aria-label="Media start time"
            className="h-6 w-[84px] text-[10.5px]"
          />
        </label>
        <label className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">End</span>
          <Input
            type="time"
            value={range.endTime}
            onChange={(e) => setRange((r) => ({ ...r, endTime: e.target.value }))}
            aria-label="Media end time"
            className="h-6 w-[84px] text-[10.5px]"
          />
        </label>
        <button
          type="button"
          onClick={() => query && setResult(searchMedia(query))}
          title={`Search ${vehicle.plate} recordings for the chosen channel and time range`}
          className="flex h-6 items-center gap-1 rounded-sm bg-electric-500 px-2 text-[10.5px] font-semibold text-white hover:bg-electric-600"
        >
          <Search className="size-3" />
          Search recordings
        </button>
        <button
          type="button"
          disabled={!result?.files.length}
          aria-label="Download selected media file"
          title="Select a recording first — no files are available in this build"
          className="ml-auto flex h-6 items-center gap-1 rounded-sm border border-navy-200 px-1.5 text-[10.5px] font-medium text-navy-700 hover:bg-navy-50 disabled:opacity-40"
        >
          <Download className="size-3" />
          Download
        </button>
      </div>

      {/* Results */}
      <div className="scroll-thin min-h-0 flex-1 overflow-auto">
        {!result ? (
          <Centre
            title="No search run yet"
            body={`Choose a channel and time range for ${vehicle.plate}, then search. Listings come from the MDVR file API.`}
          />
        ) : result.files.length === 0 ? (
          <Centre
            title={`No recordings found for ${vehicle.plate}`}
            body={result.reason}
            note="No files are fabricated in this build."
          />
        ) : (
          <table className="w-full border-collapse text-[10.5px]">
            <thead className="sticky top-0 bg-navy-50">
              <tr className="border-b border-navy-200 text-left text-[9.5px] font-semibold uppercase tracking-wide text-navy-500">
                {["File name", "Duration", "Size", "Channel", "Action"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-2 py-1">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {result.files.map((f) => (
                <tr key={f.id}>
                  <td className="px-2 py-[3px] font-medium text-navy-900">{f.fileName}</td>
                  <td className="px-2 py-[3px] tabular-nums text-navy-700">{f.durationSec}s</td>
                  <td className="px-2 py-[3px] tabular-nums text-navy-700">{f.sizeMb} MB</td>
                  <td className="px-2 py-[3px] text-navy-700">{f.channel}</td>
                  <td className="px-2 py-[3px]">
                    <Download className="size-3 text-electric-500" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Centre({ title, body, note }: { title: string; body: string; note?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
      <FolderOpen className="size-6 text-navy-300" />
      <p className="text-[11px] font-semibold text-navy-700">{title}</p>
      <p className="max-w-[540px] text-[10.5px] leading-4 text-navy-500">{body}</p>
      {note && <p className="text-[10px] font-medium text-orange-700">{note}</p>}
    </div>
  );
}
