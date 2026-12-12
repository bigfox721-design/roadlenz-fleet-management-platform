import { ArrowRight } from "lucide-react";
import { cn } from "@/utils/cn";
import type { TrackHistory } from "@/data/trackHistory";

/*
 * MAP INFORMATION OVERLAY
 *
 * The fixed-size information card that sits at the top-left of the Track map.
 *
 * GEOMETRY IS LOCKED
 *
 * Every dimension is a constant literal: the card is exactly MAP_OVERLAY_W x
 * MAP_OVERLAY_H regardless of the vehicle, its origin/destination names, the
 * route description or the road names. Nothing here reads content length to
 * decide a size, so switching vehicles cannot resize or reposition the card:
 *
 *   110px = borders 2 + row1 20 + row2 36 + row3 36 + dividers 2 + 14 spare
 *
 * Long text is absorbed by truncation, never by growing a row. Each of the three
 * rows has a fixed height and `overflow-hidden`, and every variable-length string
 * is a single line with `truncate`. The full value stays available in a `title`
 * tooltip on the truncated spans.
 *
 * The three rows are always present — including the GPS gap legend entry, which
 * is dimmed rather than removed when the layer is toggled off — so row
 * positions never shift.
 */

/** Fixed card width in px. Exported so tests/tools can assert against it. */
export const MAP_OVERLAY_W = 330;
/** Fixed card height in px. */
export const MAP_OVERLAY_H = 110;

const ROW1_H = 20;
const ROW2_H = 36;
const ROW3_H = 36;

interface TrackMapOverlayProps {
  history: TrackHistory;
  /** Vehicle registration number, shown verbatim and never truncated. */
  plate: string;
  mode: "history" | "live";
  /** Mirrors the Layers menu; the legend entry is dimmed, not hidden, when off. */
  showGaps: boolean;
  /** Mirrors the Layers menu. */
  showStops: boolean;
}

/** One legend swatch + label pair. */
function LegendItem({ swatch, label, dim }: { swatch: React.ReactNode; label: string; dim?: boolean }) {
  return (
    <span className={cn("flex shrink-0 items-center gap-1 whitespace-nowrap", dim && "opacity-40")}>
      {swatch}
      {label}
    </span>
  );
}

export function TrackMapOverlay({ history, plate, mode, showGaps, showStops }: TrackMapOverlayProps) {
  const { from, to, roads } = history.route;
  const routeText = roads.length > 0 ? `via ${roads.join(" · ")}` : "via direct road";

  return (
    <div
      className="pointer-events-none absolute left-3 top-3 z-[500] flex flex-col overflow-hidden rounded-md border border-navy-200 bg-white/95 shadow-sm"
      style={{ width: MAP_OVERLAY_W, height: MAP_OVERLAY_H }}
      data-testid="track-map-overlay"
    >
      {/* ---------- Row 1: vehicle information ---------- */}
      <div
        className="flex shrink-0 items-center gap-1.5 px-2.5"
        style={{ height: ROW1_H }}
      >
        <span
          className={cn(
            "shrink-0 rounded-sm px-1 py-px text-[8.5px] font-bold leading-[11px] tracking-wider text-white",
            history.simulated ? "bg-electric-500" : "bg-st-online"
          )}
        >
          {history.simulated ? "SIMULATED" : "LIVE"}
        </span>
        {/* Plate is a fixed-width token, so it is allowed to keep its full width. */}
        <span className="shrink-0 text-[11px] font-semibold leading-4 text-navy-900">{plate}</span>
        <span className="min-w-0 flex-1 truncate text-[10px] leading-4 text-navy-600">
          {mode === "history" ? "History" : "Live"} · Chennai, Tamil Nadu
        </span>
      </div>

      <div className="h-px shrink-0 bg-navy-100" />

      {/* ---------- Row 2: journey information ---------- */}
      <div
        className="flex shrink-0 flex-col justify-center gap-0.5 px-2.5"
        style={{ height: ROW2_H }}
      >
        <div className="flex min-w-0 items-center gap-1">
          <span className="size-1.5 shrink-0 rounded-full bg-st-online" />
          <span
            className="min-w-0 flex-1 truncate text-[10.5px] font-semibold leading-4 text-navy-900"
            title={from.name}
          >
            {from.name}
          </span>
          <ArrowRight className="size-3 shrink-0 text-navy-400" />
          <span className="size-1.5 shrink-0 rounded-full bg-st-alarm" />
          <span
            className="min-w-0 flex-1 truncate text-[10.5px] font-semibold leading-4 text-navy-900"
            title={to.name}
          >
            {to.name}
          </span>
        </div>
        <div
          className="pointer-events-auto truncate text-[9.5px] leading-3 text-navy-500"
          title={routeText}
        >
          {routeText}
        </div>
      </div>

      <div className="h-px shrink-0 bg-navy-100" />

      {/* ---------- Row 3: map legend ---------- */}
      <div
        className="flex shrink-0 flex-col justify-center gap-0.5 px-2.5 text-[9.5px] leading-3 text-navy-700"
        style={{ height: ROW3_H }}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <LegendItem
            dim={!showStops}
            swatch={
              <span className="flex size-3.5 items-center justify-center rounded-full bg-st-online text-[8px] font-bold leading-none text-white">
                S
              </span>
            }
            label="Start"
          />
          <LegendItem
            dim={!showStops}
            swatch={
              <span className="flex size-3.5 items-center justify-center rounded-full bg-st-alarm text-[8px] font-bold leading-none text-white">
                E
              </span>
            }
            label="End"
          />
          <LegendItem
            swatch={<span className="size-2 rounded-full border border-white bg-electric-500 shadow-sm" />}
            label="Recorded point"
          />
        </div>
        <div className="flex items-center gap-2 overflow-hidden">
          <LegendItem
            swatch={<span className="h-0.5 w-4 rounded bg-electric-500" />}
            label="Route"
          />
          <LegendItem
            dim={!showGaps}
            swatch={
              <span className="flex size-3 items-center justify-center rounded-full bg-st-parked text-[8px] font-bold leading-none text-white">
                !
              </span>
            }
            label="GPS gap"
          />
        </div>
      </div>
    </div>
  );
}
