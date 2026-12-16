import { X } from "lucide-react";
import type { TrackHistory } from "@/data/trackHistory";
import type { Vehicle } from "@/types/fleet";
import { STATUS_META } from "@/lib/status";
import { fmtDateTime } from "@/lib/format";

interface TrackMapOverlayProps {
  history: TrackHistory;
  vehicle: Vehicle;
  mode: "history" | "live";
  onClose: () => void;
}

function Field({ label, value }: { label: string; value: string }) {
  return <div className="grid min-w-0 grid-cols-[74px_minmax(0,1fr)] items-baseline gap-1.5 border-b border-slate-100 py-1 last:border-b-0">
    <dt className="text-[10px] font-medium leading-4 text-slate-500">{label}</dt>
    <dd className="min-w-0 break-words text-[11px] font-semibold leading-4 text-navy-900">{value}</dd>
  </div>;
}

/** Compact route details card anchored in the map corner. */
export function TrackMapOverlay({ history, vehicle, mode, onClose }: TrackMapOverlayProps) {
  const state = STATUS_META[vehicle.status];
  const status = mode === "live" ? "Live" : history.incomplete ? "Incomplete" : "Completed";
  return <section className="pointer-events-auto w-[min(390px,calc(100vw-24px))] overflow-hidden rounded-md border border-navy-200 bg-white/95 shadow-lg backdrop-blur-sm" aria-label={`Route details for ${vehicle.plate}`}>
    <header className="flex h-9 items-center gap-2 border-b border-slate-200 bg-white px-2.5">
      <span className="truncate text-xs font-bold tracking-wide text-navy-900">{vehicle.plate}</span>
      <span className="flex shrink-0 items-center gap-1 text-[10px] font-medium" style={{color:state.hex}}><i className="size-1.5 rounded-full" style={{backgroundColor:state.hex}}/>{state.label}</span>
      <button type="button" onClick={onClose} aria-label="Close route details" title="Close" className="ml-auto flex size-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X className="size-3.5"/></button>
    </header>
    <dl className="grid grid-cols-2 gap-x-3 px-2.5 py-1">
      <Field label="Company" value={vehicle.company}/>
      <Field label="Route Status" value={status}/>
      <Field label="Start Location" value={history.route.from.name}/>
      <Field label="End Location" value={history.route.to.name}/>
      <Field label="GPS Date" value={fmtDateTime(new Date(history.startMs).toISOString())}/>
      <Field label="Route Distance" value={`${history.distanceKm} km`}/>
      <Field label="GPS Points" value={String(history.records.length)}/>
      <Field label="GPS Gaps" value={String(history.gpsGaps)}/>
    </dl>
  </section>;
}
