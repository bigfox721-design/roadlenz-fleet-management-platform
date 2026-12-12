import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";
import { cn } from "@/utils/cn";
import { LAYOUT_GEOMETRY, LAYOUTS, type LayoutCount } from "@/hooks/useVideoWall";

/*
 * GRID LAYOUT DROPDOWN
 *
 * One compact control showing the current selection instead of a row of five
 * buttons. It is a self-contained popover (no portal) so it behaves predictably
 * inside the fixed toolbar: closes on outside click, on Escape, and after a pick.
 */

export function GridLayoutDropdown({
  layout,
  onChange,
}: {
  layout: LayoutCount;
  onChange: (l: LayoutCount) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Grid layout"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title="Choose grid layout"
        className={cn(
          "flex h-8 items-center gap-2 rounded-md border px-2.5 text-[12px] font-medium text-navy-800 transition-colors",
          open ? "border-electric-400 bg-electric-50" : "border-navy-200 hover:border-navy-300 hover:bg-navy-50"
        )}
      >
        <LayoutGrid className="size-4 text-navy-600" />
        <span className="tabular-nums">
          {layout} {layout === 1 ? "Panel" : "Panels"} ({LAYOUT_GEOMETRY[layout].label})
        </span>
        <ChevronDown className={cn("size-4 text-navy-500 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Grid layout options"
          className="absolute left-0 top-[34px] z-[1200] w-[196px] overflow-hidden rounded-md border border-navy-200 bg-white py-1 shadow-md"
        >
          <p className="px-2 pb-0.5 pt-0.5 text-[8.5px] font-semibold uppercase tracking-wide text-navy-400">
            Grid layout
          </p>
          {LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              role="menuitemradio"
              aria-checked={layout === l}
              onClick={() => {
                onChange(l);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[11.5px] transition-colors",
                layout === l ? "bg-electric-50 font-semibold text-electric-700" : "text-navy-700 hover:bg-navy-50"
              )}
            >
              <span className="flex size-3 items-center justify-center">
                {layout === l ? <Check className="size-3" /> : null}
              </span>
              {l} {l === 1 ? "Panel" : "Panels"} ({LAYOUT_GEOMETRY[l].label})
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
