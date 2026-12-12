import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/utils/cn";

/*
 * SPLIT HANDLE
 *
 * A real draggable divider. Pointer events (with a wide invisible hit area),
 * plus arrow-key support so it is usable without a mouse.
 *
 * The parent owns the measured value; this component only reports deltas in
 * pixels, which keeps the clamping logic next to the state it protects.
 */

interface Props {
  orientation: "vertical" | "horizontal";
  /** Accessible name, e.g. "Resize camera and map areas". */
  label: string;
  /** Called with the pointer position in client pixels. */
  onDrag: (clientPx: number) => void;
  /** Called with a relative nudge from the keyboard, in pixels. */
  onNudge: (deltaPx: number) => void;
  /** Current value, exposed to assistive tech. */
  valueNow?: number;
  valueMin?: number;
  valueMax?: number;
  className?: string;
}

export function SplitHandle({
  orientation,
  label,
  onDrag,
  onNudge,
  valueNow,
  valueMin,
  valueMax,
  className,
}: Props) {
  const dragging = useRef(false);
  const vertical = orientation === "vertical";

  /*
   * The drag listeners are attached once and read the current callbacks from
   * refs. Registering them in an effect keyed on `onDrag` would tear the
   * listener down on every render — i.e. on the first pointer move — and the
   * drag would silently stop after one step.
   */
  const onDragRef = useRef(onDrag);
  onDragRef.current = onDrag;

  const stop = useCallback(() => {
    dragging.current = false;
    document.body.style.removeProperty("cursor");
    document.body.style.removeProperty("user-select");
  }, []);

  useEffect(() => {
    const move = (e: MouseEvent) => {
      if (!dragging.current) return;
      e.preventDefault();
      onDragRef.current(vertical ? e.clientX : e.clientY);
    };
    const up = () => {
      if (dragging.current) stop();
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      stop();
    };
  }, [stop, vertical]);

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={valueNow}
      aria-valuemin={valueMin}
      aria-valuemax={valueMax}
      tabIndex={0}
      title={`${label} — drag, or use the arrow keys`}
      onMouseDown={(e) => {
        e.preventDefault();
        dragging.current = true;
        document.body.style.cursor = vertical ? "col-resize" : "row-resize";
        document.body.style.userSelect = "none";
        onDrag(vertical ? e.clientX : e.clientY);
      }}
      onKeyDown={(e) => {
        const back = vertical ? "ArrowLeft" : "ArrowUp";
        const fwd = vertical ? "ArrowRight" : "ArrowDown";
        if (e.key === back) {
          e.preventDefault();
          onNudge(-16);
        } else if (e.key === fwd) {
          e.preventDefault();
          onNudge(16);
        } else if (e.key === "Home") {
          e.preventDefault();
          onNudge(-10000);
        } else if (e.key === "End") {
          e.preventDefault();
          onNudge(10000);
        }
      }}
      className={cn(
        "group relative z-10 shrink-0 bg-navy-200 transition-colors hover:bg-electric-400 focus-visible:bg-electric-400 focus-visible:outline-none",
        vertical ? "w-1 cursor-col-resize" : "h-1 cursor-row-resize",
        className
      )}
    >
      {/* Wider invisible hit area so the handle is easy to grab. */}
      <span className={cn("absolute", vertical ? "-left-1.5 -right-1.5 inset-y-0" : "-top-1.5 -bottom-1.5 inset-x-0")} />
      {/* Grip indicator. */}
      <span
        className={cn(
          "pointer-events-none absolute rounded-full bg-navy-400 group-hover:bg-white",
          vertical ? "left-1/2 top-1/2 h-6 w-px -translate-x-1/2 -translate-y-1/2" : "left-1/2 top-1/2 h-px w-6 -translate-x-1/2 -translate-y-1/2"
        )}
      />
    </div>
  );
}
