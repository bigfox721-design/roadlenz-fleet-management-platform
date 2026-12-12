import { useEffect, useState } from "react";
import { useFleet } from "@/context/FleetContext";
import { fmtClock } from "@/lib/format";

/** Compact global status bar shown on every page. */
export function StatusFooter() {
  const { counts } = useFleet();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const items = [
    { label: "Total Vehicles", value: counts.total, dot: "bg-navy-700" },
    { label: "Online", value: counts.online, dot: "bg-st-online" },
    { label: "Driving", value: counts.driving, dot: "bg-st-driving" },
    { label: "Parking", value: counts.parked, dot: "bg-st-parked" },
    { label: "Offline", value: counts.offline, dot: "bg-st-offline" },
    { label: "Alarm", value: counts.alarm, dot: "bg-st-alarm" },
  ];

  return (
    /* Fixed height, never shrinks, never wraps: the status bar is always fully
       visible regardless of viewport height or how many counters are shown. */
    <footer className="flex h-7 min-h-7 shrink-0 items-center gap-3 border-t border-navy-200 bg-white px-3 text-[11px] text-navy-600">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto whitespace-nowrap scroll-thin">
        {items.map((item, i) => (
          <div key={item.label} className="flex shrink-0 items-center">
            {i > 0 && <span className="mr-2 h-3 w-px shrink-0 bg-navy-200" />}
            <span className="flex items-center gap-1">
              <span className={`size-1.5 shrink-0 rounded-full ${item.dot}`} />
              <span className="hidden sm:inline">{item.label}</span>
              <span className="font-semibold tabular-nums text-navy-900">{item.value}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="tabular-nums text-navy-600">{fmtClock(now)}</span>
        <span className="flex items-center gap-1.5 font-medium text-st-online">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-st-online opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-st-online" />
          </span>
          Server Online
        </span>
      </div>
    </footer>
  );
}
