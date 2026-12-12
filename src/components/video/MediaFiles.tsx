import { useState } from "react";
import { Download, FolderOpen, Search } from "lucide-react";
import { searchMedia, type MediaFileRecord, type MediaQuery } from "@/data/videoDemo";
import { CAMERA_IDS, videoProfile, type CameraId } from "@/data/videoCameras";
import type { Vehicle } from "@/types/fleet";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/utils/cn";

/*
 * MEDIA FILES TAB
 *
 * The query form is real — vehicle, channel, date and time range all feed a
 * search. There is no file storage service, so `searchMedia` returns an explicit
 * empty state rather than fabricated recordings. The download action is disabled
 * because there is nothing to download.
 */

export function MediaFiles({ vehicles, plate }: { vehicles: Vehicle[]; plate: string }) {
  const [form, setForm] = useState<MediaQuery>({
    plate,
    channel: "all",
    date: "",
    startTime: "00:00",
    endTime: "23:59",
  });
  const [result, setResult] = useState<{ files: MediaFileRecord[]; available: boolean; reason: string } | null>(null);

  const vehicle = vehicles.find((v) => v.plate === form.plate) ?? vehicles[0];
  const profile = vehicle ? videoProfile(vehicle) : null;

  const runSearch = () => setResult(searchMedia(form));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Query bar */}
      <div className="flex shrink-0 flex-wrap items-end gap-1.5 border-b border-navy-100 px-2 py-1.5">
        <Field label="Vehicle">
          <Select
            value={form.plate}
            onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value }))}
            aria-label="Media vehicle"
            className="h-6 w-[122px] text-[10.5px]"
          >
            {vehicles.map((v) => (
              <option key={v.plate} value={v.plate}>
                {v.plate}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Channel">
          <Select
            value={form.channel}
            onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value as CameraId | "all" }))}
            aria-label="Media channel"
            className="h-6 w-[92px] text-[10.5px]"
          >
            <option value="all">All</option>
            {/* Only channels this vehicle actually has. */}
            {(profile?.channels.map((c) => c.id) ?? CAMERA_IDS).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date">
          <Input
            type="date"
            value={form.date}
            onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
            aria-label="Media date"
            className="h-6 w-[118px] text-[10.5px]"
          />
        </Field>
        <Field label="Start">
          <Input
            type="time"
            value={form.startTime}
            onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
            aria-label="Media start time"
            className="h-6 w-[84px] text-[10.5px]"
          />
        </Field>
        <Field label="End">
          <Input
            type="time"
            value={form.endTime}
            onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
            aria-label="Media end time"
            className="h-6 w-[84px] text-[10.5px]"
          />
        </Field>
        <button
          type="button"
          onClick={runSearch}
          className="flex h-6 items-center gap-1 rounded-sm bg-electric-500 px-2 text-[10.5px] font-semibold text-white hover:bg-electric-600"
        >
          <Search className="size-3" />
          Search recordings
        </button>
        <button
          type="button"
          disabled={!result?.files.length}
          aria-label="Download selected media file"
          className="ml-auto flex h-6 items-center gap-1 rounded-sm border border-navy-200 px-1.5 text-[10.5px] font-medium text-navy-700 hover:bg-navy-50 disabled:opacity-40"
        >
          <Download className="size-3" />
          Download
        </button>
      </div>

      {/* Results / empty state */}
      <div className="scroll-thin min-h-0 flex-1 overflow-auto">
        {!result ? (
          <Centre
            icon={<FolderOpen className="size-6 text-navy-300" />}
            title="No search run yet"
            body="Choose a vehicle, channel and time range, then search. Media listings come from the MDVR file API."
          />
        ) : result.files.length === 0 ? (
          <Centre
            icon={<FolderOpen className="size-6 text-navy-300" />}
            title="No media files available"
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">{label}</span>
      {children}
    </label>
  );
}

function Centre({ icon, title, body, note }: { icon: React.ReactNode; title: string; body: string; note?: string }) {
  return (
    <div className={cn("flex h-full flex-col items-center justify-center gap-1 px-6 text-center")}>
      {icon}
      <p className="text-[11px] font-semibold text-navy-700">{title}</p>
      <p className="max-w-[520px] text-[10.5px] leading-4 text-navy-500">{body}</p>
      {note && <p className="text-[10px] font-medium text-orange-700">{note}</p>}
    </div>
  );
}
