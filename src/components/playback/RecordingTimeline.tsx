import { useCallback, useMemo, useRef } from "react";
import {
  CalendarClock,
  Download,
  FileVideo,
  FolderDown,
  ListChecks,
  Lock,
  PlayCircle,
  Clock3,
} from "lucide-react";
import { cn } from "@/utils/cn";
import {
  fmtClockOfDay,
  fmtShortDate,
  type RecordingChannel,
  type RecordingEventRow,
  type RecordingFile,
  type RecordingIndex,
} from "@/data/playback";
import type { CameraId } from "@/data/videoCameras";

/*
 * RECORDING TIMELINE + INFORMATION TABS
 *
 * Time     per-channel lanes: recorded runs, gaps and alarm runs, with the
 *          playhead drawn across all of them. Clicking a lane seeks; clicking a
 *          run seeks to its start.
 * File     the device's file listing for this window.
 * Events   alarm/event records, each seeking to its timestamp.
 * Exports  clips the operator has queued in this session.
 *
 * Everything scrolls inside its own box — the panel never grows the page.
 */

export type InfoTabKey = "time" | "file" | "events" | "exports";

export interface ExportRow {
  id: string;
  plate: string;
  channels: CameraId[];
  startMs: number;
  endMs: number;
  progress: number;
  status: "queued" | "exporting" | "ready" | "blocked";
  /** Why a clip cannot be produced, when status is "blocked". */
  reason?: string;
}

interface Props {
  tab: InfoTabKey;
  onTab: (t: InfoTabKey) => void;
  index: RecordingIndex | null;
  status: "idle" | "loading" | "ready" | "error";
  channels: RecordingChannel[];
  cursorMs: number;
  activeChannel: CameraId | null;
  onSeek: (ms: number) => void;
  onSelectChannel: (c: CameraId) => void;
  onPlayFile: (f: RecordingFile) => void;
  onPlayEvent: (e: RecordingEventRow) => void;
  exports: ExportRow[];
  onDownloadFile: (f: RecordingFile) => void;
}

export const INFO_TABS: { key: InfoTabKey; label: string; icon: typeof Clock3 }[] = [
  { key: "time", label: "Time", icon: Clock3 },
  { key: "file", label: "File", icon: FileVideo },
  { key: "events", label: "Events", icon: ListChecks },
  { key: "exports", label: "Exports", icon: FolderDown },
];

export function RecordingTimeline({
  tab,
  onTab,
  index,
  status,
  channels,
  cursorMs,
  activeChannel,
  onSeek,
  onSelectChannel,
  onPlayFile,
  onPlayEvent,
  exports,
  onDownloadFile,
}: Props) {
  const counts = {
    file: index?.files.length ?? 0,
    events: index?.events.length ?? 0,
    exports: exports.length,
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {/* ---- Tab strip ---- */}
      <div className="flex h-8 shrink-0 items-center gap-0.5 border-b border-navy-200 px-2">
        {INFO_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          const badge = counts[t.key as keyof typeof counts];
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTab(t.key)}
              title={`${t.label}${badge !== undefined ? ` — ${badge} records` : ""}`}
              className={cn(
                "flex h-full items-center gap-1.5 border-b-2 px-2.5 text-[11.5px] font-semibold transition-colors [&_svg]:size-3.5",
                active
                  ? "border-electric-500 text-electric-700"
                  : "border-transparent text-navy-600 hover:text-navy-900"
              )}
            >
              <Icon />
              {t.label}
              {badge !== undefined && badge > 0 && (
                <span className="rounded-sm bg-navy-100 px-1 text-[9px] font-bold tabular-nums text-navy-600">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
        <span className="ml-auto hidden shrink-0 items-center gap-1 pr-1 text-[10px] text-navy-500 lg:flex">
          <Lock className="size-3" />
          {index?.simulated ? "Demo index — no recording service connected" : "Live recording index"}
        </span>
      </div>

      {/* ---- Body ---- */}
      <div className="min-h-0 flex-1 overflow-hidden" role="tabpanel">
        {tab === "time" && (
          <TimeLanes
            index={index}
            status={status}
            channels={channels}
            cursorMs={cursorMs}
            activeChannel={activeChannel}
            onSeek={onSeek}
            onSelectChannel={onSelectChannel}
          />
        )}
        {tab === "file" && (
          <FileTable
            index={index}
            status={status}
            onPlay={onPlayFile}
            onDownload={onDownloadFile}
          />
        )}
        {tab === "events" && <EventTable index={index} status={status} onPlay={onPlayEvent} />}
        {tab === "exports" && <ExportTable rows={exports} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Time tab — channel lanes                                            */
/* ------------------------------------------------------------------ */

function TimeLanes({
  index,
  status,
  channels,
  cursorMs,
  activeChannel,
  onSeek,
  onSelectChannel,
}: {
  index: RecordingIndex | null;
  status: "idle" | "loading" | "ready" | "error";
  channels: RecordingChannel[];
  cursorMs: number;
  activeChannel: CameraId | null;
  onSeek: (ms: number) => void;
  onSelectChannel: (c: CameraId) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const startMs = index?.session.startMs ?? 0;
  const endMs = index?.session.endMs ?? 0;
  const span = Math.max(1, endMs - startMs);

  const pct = (ms: number) => Math.min(100, Math.max(0, ((ms - startMs) / span) * 100));

  /** Hour tick marks across the session, at most ~10. */
  const ticks = useMemo(() => {
    if (!index || span <= 0) return [];
    const out: { label: string; left: number }[] = [];
    const first = new Date(startMs);
    first.setMinutes(0, 0, 0);
    const stepH = span > 6 * 3600_000 ? 1 : 0.5;
    for (let t = first.getTime(); t <= endMs; t += stepH * 3600_000) {
      if (t >= startMs) out.push({ label: fmtClockOfDay(t).slice(0, 5), left: pct(t) });
      if (out.length > 14) break;
    }
    return out;
  }, [index, startMs, endMs, span]);

  const seekAt = useCallback(
    (clientX: number) => {
      const box = trackRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0) return;
      const f = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
      onSeek(startMs + f * span);
    },
    [onSeek, startMs, span]
  );

  const beginScrub = (clientX: number) => {
    dragging.current = true;
    seekAt(clientX);
    const move = (e: MouseEvent) => dragging.current && seekAt(e.clientX);
    const up = () => {
      dragging.current = false;
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  if (status === "idle" || !index) {
    return (
      <EmptyLanes
        title="No recording loaded"
        note="Choose a vehicle and window on the left, then run a search to build the channel timelines."
      />
    );
  }

  if (status === "loading") {
    return <EmptyLanes title="Reading the device index" note="Building channel timelines…" pulse />;
  }

  if (index.empty) {
    return <EmptyLanes title="No Recording Available" note={index.emptyReason ?? "Nothing was recorded in this window."} />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Date + legend strip */}
      <div className="flex h-6 shrink-0 items-center gap-3 border-b border-navy-100 px-3 text-[10px] text-navy-500">
        <span className="flex items-center gap-1 font-semibold text-navy-700">
          <CalendarClock className="size-3" />
          {fmtShortDate(startMs)}
        </span>
        <span className="tabular-nums">
          {fmtClockOfDay(startMs)} → {fmtClockOfDay(endMs)}
        </span>
        <div className="ml-auto flex items-center gap-3">
          <Legend className="bg-electric-500" label="Recording" />
          <Legend className="bg-navy-200" label="No Recording" />
          <Legend className="bg-red-400" label="Event/Alarm" />
        </div>
      </div>

      {/* Lanes */}
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-1.5">
        <div className="flex">
          {/* Channel labels column */}
          <div className="w-[112px] shrink-0 pr-2">
            <div className="h-4" />
            {channels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChannel(ch.id)}
                aria-pressed={activeChannel === ch.id}
                title={`Select ${ch.id} ${ch.label} — click to drive the transport with this channel`}
                className={cn(
                  "flex h-6 w-full items-center gap-1.5 text-left text-[10.5px] transition-colors",
                  activeChannel === ch.id
                    ? "font-semibold text-electric-700"
                    : "text-navy-700 hover:text-navy-900"
                )}
              >
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    ch.unavailable ? "bg-navy-300" : "bg-electric-500"
                  )}
                />
                <span className="truncate">
                  {ch.id} - {ch.label}
                </span>
              </button>
            ))}
          </div>

          {/* Track area */}
          <div className="min-w-0 flex-1">
            {/* Time ruler */}
            <div className="relative h-4 select-none">
              {ticks.map((t) => (
                <span
                  key={t.label + t.left}
                  className="absolute top-0 -translate-x-1/2 text-[9px] tabular-nums text-navy-400"
                  style={{ left: `${t.left}%` }}
                >
                  {t.label}
                </span>
              ))}
            </div>

            <div
              ref={trackRef}
              onMouseDown={(e) => {
                /* Only scrub when the click landed on the track, not a lane button. */
                e.preventDefault();
                beginScrub(e.clientX);
              }}
              className="relative cursor-crosshair"
            >
              {ticks.map((t) => (
                <span
                  key={`grid-${t.label}-${t.left}`}
                  className="pointer-events-none absolute bottom-0 top-0 z-0 w-px bg-navy-100"
                  style={{ left: `${t.left}%` }}
                />
              ))}

              {channels.map((ch) => {
                const segments = index.segments.filter((s) => s.channel === ch.id);
                const inactive = activeChannel && activeChannel !== ch.id;
                return (
                  <div
                    key={ch.id}
                    data-lane={ch.id}
                    className={cn(
                      "relative mb-1 h-6 overflow-hidden rounded-sm bg-navy-100/70",
                      inactive && "opacity-70"
                    )}
                  >
                    {ch.unavailable ? (
                      <span className="absolute inset-0 flex items-center justify-center text-[9px] font-medium text-navy-400">
                        Channel Unavailable
                      </span>
                    ) : (
                      segments.map((s) => (
                        <button
                          key={`${s.channel}-${s.startMs}`}
                          type="button"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            onSeek(s.startMs);
                          }}
                          title={`${s.kind === "event" ? s.label : s.kind === "gap" ? "No recording" : "Recording"} · ${fmtClockOfDay(
                            s.startMs
                          )} → ${fmtClockOfDay(s.endMs)} — click to play from here`}
                          className={cn(
                            "absolute inset-y-0 rounded-[2px] transition-opacity",
                            s.kind === "recording" && "bg-electric-500 hover:bg-electric-600",
                            s.kind === "gap" && "bg-transparent",
                            s.kind === "event" && "bg-red-400 hover:bg-red-500"
                          )}
                          style={{ left: `${pct(s.startMs)}%`, width: `${Math.max(0.4, pct(s.endMs) - pct(s.startMs))}%` }}
                        />
                      ))
                    )}
                  </div>
                );
              })}

              {/* Playhead across every lane, with its clock badge */}
              <div
                className="pointer-events-none absolute -top-4 bottom-0 z-10 w-px bg-navy-900"
                style={{ left: `${pct(cursorMs)}%` }}
              >
                <span className="absolute -left-1 top-0 size-1.5 -translate-y-1/2 rounded-full bg-navy-900" />
                <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-sm bg-navy-900 px-1.5 py-0.5 text-[9.5px] font-semibold tabular-nums text-white shadow-sm">
                  {fmtClockOfDay(cursorMs)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={cn("size-1.5 rounded-sm", className)} />
      {label}
    </span>
  );
}

function EmptyLanes({ title, note, pulse }: { title: string; note: string; pulse?: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
      <CalendarClock className={cn("size-4 text-navy-300", pulse && "animate-pulse")} />
      <p className="text-[11px] font-semibold text-navy-700">{title}</p>
      <p className="max-w-[420px] text-[10px] leading-4 text-navy-500">{note}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* File tab                                                            */
/* ------------------------------------------------------------------ */

function FileTable({
  index,
  status,
  onPlay,
  onDownload,
}: {
  index: RecordingIndex | null;
  status: string;
  onPlay: (f: RecordingFile) => void;
  onDownload: (f: RecordingFile) => void;
}) {
  if (!index || status !== "ready" || index.empty) {
    return <TableEmpty status={status} what="file listing" />;
  }
  return (
    <div className="scroll-thin h-full overflow-auto">
      <table className="w-full border-collapse text-[11px]">
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-navy-200 text-left text-[10px] font-semibold uppercase tracking-wide text-navy-500">
            <Th>File name</Th>
            <Th className="w-[52px]">Ch</Th>
            <Th className="w-[74px]">Start</Th>
            <Th className="w-[74px]">End</Th>
            <Th className="w-[62px] text-right">Size</Th>
            <Th className="w-[84px]">Source</Th>
            <Th className="w-[92px] text-right">Action</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-100">
          {index.files.map((f) => (
            <tr key={f.id} className="hover:bg-navy-50">
              <td className="truncate px-2 py-1 font-mono text-[10px] text-navy-800" title={f.name}>
                {f.name}
              </td>
              <td className="px-2 py-1 font-semibold text-navy-700">{f.channel}</td>
              <td className="px-2 py-1 tabular-nums text-navy-700">{fmtClockOfDay(f.startMs)}</td>
              <td className="px-2 py-1 tabular-nums text-navy-700">{fmtClockOfDay(f.endMs)}</td>
              <td className="px-2 py-1 text-right tabular-nums text-navy-700">{f.sizeMb.toFixed(0)} MB</td>
              <td className="px-2 py-1 text-navy-600">Device SD</td>
              <td className="px-2 py-1">
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => onPlay(f)}
                    aria-label={`Play ${f.name}`}
                    title="Play this file from its start"
                    className="flex size-5 items-center justify-center rounded-sm text-electric-600 hover:bg-electric-50 [&_svg]:size-3.5"
                  >
                    <PlayCircle />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(f)}
                    aria-label={`Download ${f.name}`}
                    title="Queue this file for download"
                    className="flex size-5 items-center justify-center rounded-sm text-navy-600 hover:bg-navy-100 [&_svg]:size-3.5"
                  >
                    <Download />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Events tab                                                          */
/* ------------------------------------------------------------------ */

function EventTable({
  index,
  status,
  onPlay,
}: {
  index: RecordingIndex | null;
  status: string;
  onPlay: (e: RecordingEventRow) => void;
}) {
  if (!index || status !== "ready" || index.empty) {
    return <TableEmpty status={status} what="event records" />;
  }
  if (index.events.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
        <ListChecks className="size-4 text-navy-300" />
        <p className="text-[11px] font-semibold text-navy-700">No events in this window</p>
        <p className="text-[10px] text-navy-500">The device recorded no alarm events for this search.</p>
      </div>
    );
  }
  return (
    <div className="scroll-thin h-full overflow-auto">
      <table className="w-full border-collapse text-[11px]">
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-navy-200 text-left text-[10px] font-semibold uppercase tracking-wide text-navy-500">
            <Th className="w-[132px]">Timestamp</Th>
            <Th className="w-[92px]">Vehicle</Th>
            <Th className="w-[46px]">Ch</Th>
            <Th className="w-[128px]">Event type</Th>
            <Th>Description</Th>
            <Th className="w-[88px] text-right">Action</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-100">
          {index.events.map((e) => (
            <tr key={e.id} className="hover:bg-navy-50">
              <td className="px-2 py-1 tabular-nums text-navy-700">
                {fmtShortDate(e.t)} {fmtClockOfDay(e.t)}
              </td>
              <td className="px-2 py-1 font-semibold text-navy-800">{index.plate}</td>
              <td className="px-2 py-1 text-navy-700">{e.channel}</td>
              <td className="px-2 py-1">
                <span
                  className={cn(
                    "rounded-sm border px-1 py-px text-[9.5px] font-semibold",
                    e.severity === "High"
                      ? "border-red-200 bg-red-50 text-red-700"
                      : e.severity === "Medium"
                        ? "border-orange-200 bg-orange-50 text-orange-700"
                        : "border-navy-200 bg-navy-50 text-navy-600"
                  )}
                >
                  {e.type}
                </span>
              </td>
              <td className="truncate px-2 py-1 text-navy-600" title={e.description}>
                {e.description}
              </td>
              <td className="px-2 py-1 text-right">
                <button
                  type="button"
                  onClick={() => onPlay(e)}
                  title="Jump the playhead to this event"
                  className="flex h-5 items-center gap-1 rounded-sm border border-navy-200 px-1.5 text-[10px] font-medium text-navy-700 hover:bg-navy-50 [&_svg]:size-3"
                >
                  <PlayCircle />
                  Play
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Exports tab                                                         */
/* ------------------------------------------------------------------ */

const EXPORT_META = {
  queued: { label: "Queued", className: "border-navy-200 bg-navy-50 text-navy-600" },
  exporting: { label: "Exporting", className: "border-electric-200 bg-electric-50 text-electric-700" },
  ready: { label: "Ready", className: "border-green-200 bg-green-50 text-green-700" },
  blocked: { label: "Cannot export", className: "border-orange-200 bg-orange-50 text-orange-700" },
} as const;

function ExportTable({ rows }: { rows: ExportRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
        <FolderDown className="size-4 text-navy-300" />
        <p className="text-[11px] font-semibold text-navy-700">No clips queued</p>
        <p className="max-w-[420px] text-[10px] leading-4 text-navy-500">
          Use the download action on a file or the toolbar to queue a clip. Exports need a recording
          service, so queued clips wait rather than silently failing.
        </p>
      </div>
    );
  }
  return (
    <div className="scroll-thin h-full overflow-auto">
      <table className="w-full border-collapse text-[11px]">
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-navy-200 text-left text-[10px] font-semibold uppercase tracking-wide text-navy-500">
            <Th className="w-[92px]">Vehicle</Th>
            <Th className="w-[120px]">Channels</Th>
            <Th className="w-[142px]">Window</Th>
            <Th className="w-[112px]">Progress</Th>
            <Th>Status</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-100">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-navy-50">
              <td className="px-2 py-1 font-semibold text-navy-800">{r.plate}</td>
              <td className="px-2 py-1 text-navy-700">{r.channels.join(", ")}</td>
              <td className="px-2 py-1 tabular-nums text-navy-600">
                {fmtClockOfDay(r.startMs)} → {fmtClockOfDay(r.endMs)}
              </td>
              <td className="px-2 py-1">
                <div className="flex items-center gap-1.5">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-navy-100">
                    <div className="h-full rounded-full bg-electric-500" style={{ width: `${r.progress}%` }} />
                  </div>
                  <span className="w-6 shrink-0 text-right text-[9.5px] tabular-nums text-navy-500">
                    {r.progress}%
                  </span>
                </div>
              </td>
              <td className="px-2 py-1">
                <span
                  className={cn("rounded-sm border px-1 py-px text-[9.5px] font-semibold", EXPORT_META[r.status].className)}
                  title={r.reason}
                >
                  {EXPORT_META[r.status].label}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th className={cn("whitespace-nowrap px-2 py-1 font-semibold", className)}>{children}</th>;
}

function TableEmpty({ status, what }: { status: string; what: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
      <FileVideo className="size-4 text-navy-300" />
      <p className="text-[11px] font-semibold text-navy-700">
        {status === "loading" ? "Loading" : "No"} {what}
      </p>
      <p className="text-[10px] text-navy-500">
        {status === "loading" ? "Reading the device index…" : "Run a search to load the recording index."}
      </p>
    </div>
  );
}
