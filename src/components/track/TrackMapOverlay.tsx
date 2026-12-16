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

function InlineField({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return <div className={`grid min-w-0 items-center gap-2 px-2.5 py-1 ${wide ? "grid-cols-[88px_minmax(0,1fr)]" : "grid-cols-[58px_minmax(0,1fr)]"}`}>
    <dt className="text-[10px] font-medium leading-4 text-slate-500">{label}</dt>
    <dd className="min-w-0 break-words text-[11px] font-semibold leading-4 text-navy-900 [overflow-wrap:anywhere]">{value}</dd>
  </div>;
}

/** Compact route details card with the key route fields and no demo-feed messaging. */
export function TrackMapOverlay({ history, vehicle, mode, onClose }: TrackMapOverlayProps) {
  const state = STATUS_META[vehicle.status];
  const routeStatus = mode === "live" ? "Live" : history.incomplete ? "Incomplete" : "Completed";
  return <section className="pointer-events-auto w-[390px] max-w-full overflow-hidden rounded-md border border-navy-200 bg-white/95 shadow-lg backdrop-blur-sm" aria-label={`Route details for ${vehicle.plate}`}>
    <header className="flex min-h-9 items-center gap-2 border-b border-slate-200 bg-white px-3 py-1">
      <span className="min-w-0 flex-1 break-all text-xs font-bold tracking-wide text-navy-900">{vehicle.plate}</span>
      <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold" style={{ color: state.hex }}><i className="size-1.5 rounded-full" style={{ backgroundColor: state.hex }} />{state.label}</span>
      <button type="button" onClick={onClose} aria-label="Close route details" title="Close" className="flex size-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X className="size-3.5" /></button>
    </header>
    <dl className="divide-y divide-slate-100">
      <div className="grid grid-cols-2 divide-x divide-slate-100">
        <InlineField label="Company" value={vehicle.company} />
        <InlineField label="Route Status" value={routeStatus} />
      </div>
      <InlineField label="Start Location" value={history.route.from.name} wide />
      <InlineField label="End Location" value={history.route.to.name} wide />
      <div className="grid grid-cols-2 divide-x divide-slate-100">
        <InlineField label="GPS Date" value={fmtDateTime(new Date(history.startMs).toISOString())} />
        <InlineField label="Route Distance" value={`${history.distanceKm} km`} />
      </div>
      <div className="grid grid-cols-2 divide-x divide-slate-100">
        <InlineField label="GPS Points" value={String(history.records.length)} />
        <InlineField label="GPS Gaps" value={String(history.gpsGaps)} />
      </div>
    </dl>
  </section>;
}
