import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";
import { cn } from "@/utils/cn";
import { LAYOUT_GEOMETRY, LAYOUTS, type LayoutCount } from "@/hooks/useVideoWall";

/** Compact, self-contained 3-column layout picker. */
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

  const { label } = LAYOUT_GEOMETRY[layout];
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
          "flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium text-navy-800 transition-colors",
          open ? "border-electric-400 bg-electric-50" : "border-navy-200 hover:border-navy-300 hover:bg-navy-50"
        )}
      >
        <LayoutGrid className="size-3.5 text-navy-600" />
        <span className="tabular-nums">{layout} {layout === 1 ? "Panel" : "Panels"} · {label}</span>
        <ChevronDown className={cn("size-3.5 text-navy-500 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Grid layout options"
          className="absolute left-0 top-[34px] z-[1200] w-[288px] rounded-md border border-navy-200 bg-white p-1.5 shadow-md"
        >
          <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide text-navy-400">
            Camera panels · grid dimensions
          </p>
          <div className="grid grid-cols-3 gap-1">
            {LAYOUTS.map((count) => {
              const geometry = LAYOUT_GEOMETRY[count];
              const selected = layout === count;
              return (
                <button
                  key={count}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  aria-label={`${count} ${count === 1 ? "panel" : "panels"}, ${geometry.label}`}
                  onClick={() => {
                    onChange(count);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex h-10 min-w-0 items-center gap-1 rounded border px-1 text-left transition-colors",
                    selected
                      ? "border-electric-300 bg-electric-50 text-electric-700"
                      : "border-transparent text-navy-700 hover:border-navy-200 hover:bg-navy-50"
                  )}
                >
                  <MiniGrid count={count} cols={geometry.cols} rows={geometry.rows} selected={selected} />
                  <span className="min-w-0 flex-1">
                    <span className="block whitespace-nowrap text-[9px] font-semibold leading-3">
                      {count} {count === 1 ? "Panel" : "Panels"}
                    </span>
                    <span className="block text-[9px] leading-3 tabular-nums text-navy-500">{geometry.label}</span>
                  </span>
                  {selected && <Check className="size-3 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniGrid({ count, cols, rows, selected }: { count: number; cols: number; rows: number; selected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid h-3.5 w-4 shrink-0 gap-px", selected ? "text-electric-500" : "text-navy-400")}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="rounded-[1px] border border-current" />
      ))}
    </span>
  );
}
