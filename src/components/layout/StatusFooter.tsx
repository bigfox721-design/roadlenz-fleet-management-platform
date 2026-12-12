import { useEffect, useState } from "react";
import { Bus, Car, CircleCheck, Clock, Server, Video } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { isVideoCapable } from "@/data/videoCameras";
import { useActivePanels } from "@/lib/panelActivity";

/**
 * Compact global status bar shown on every page.
 *
 * Every counter is derived from fleet state, so it can never drift from the rest
 * of the app. The bar is a fixed-height row with clipped overflow: it is always
 * fully visible and never scrolls, whatever the viewport height.
 */
export function StatusFooter() {
  const { counts, vehicles, lastUpdated } = useFleet();
  /* Real count published by the video wall; absent on other routes. */
  const activePanels = useActivePanels();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const videoCapable = vehicles.filter((v) => isVideoCapable(v)).length;

  return (
    <footer className="flex h-9 min-h-9 shrink-0 items-center gap-3 overflow-hidden whitespace-nowrap border-t border-navy-200 bg-white px-3 text-[11.5px] text-navy-600">
      <div className="scroll-thin flex min-w-0 flex-1 items-center gap-3 overflow-x-auto">
        <Item icon={<Bus />} label="Total Vehicles:" value={counts.total} />
        <Sep />
        <Item dot="bg-st-online" label="Online:" value={counts.online} valueClass="text-green-700" />
        <Sep />
        <Item icon={<Car />} dot="bg-st-driving" label="Driving:" value={counts.driving} valueClass="text-electric-600" />
        <Sep />
        <Item dot="bg-st-parked" label="Parking:" value={counts.parked} valueClass="text-orange-600" />
        <Sep />
        <Item dot="bg-st-offline" label="Offline:" value={counts.offline} valueClass="text-slate-500" />
        <Sep />
        <Item dot="bg-st-alarm" label="Alarm:" value={counts.alarm} valueClass="text-red-600" />
        <Sep />
        <Item icon={<Video />} label="Video-Capable:" value={videoCapable} />
        {activePanels !== undefined && (
          <>
            <Sep />
            <Item icon={<CircleCheck />} label="Active Panels:" value={activePanels} />
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span className="flex items-center gap-1.5 font-medium text-st-online">
          <Server className="size-3.5" />
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-st-online opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-st-online" />
          </span>
          Server Online
        </span>
        <Sep />
        <span className="flex items-center gap-1.5 text-navy-600" title={`Telemetry feed last updated at ${lastUpdated.toLocaleTimeString()}`}>
          <Clock className="size-3.5" />
          Last Updated:{" "}
          <span className="font-semibold tabular-nums text-navy-900">
            {now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}
          </span>
        </span>
      </div>
    </footer>
  );
}

function Item({
  icon,
  dot,
  label,
  value,
  valueClass,
}: {
  icon?: React.ReactNode;
  dot?: string;
  label: string;
  value: number;
  valueClass?: string;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {icon && <span className="text-navy-500 [&_svg]:size-3.5">{icon}</span>}
      {dot && <span className={`size-2 shrink-0 rounded-full ${dot}`} />}
      <span className="text-navy-600">{label}</span>
      <span className={`font-semibold tabular-nums ${valueClass ?? "text-navy-900"}`}>{value}</span>
    </span>
  );
}

function Sep() {
  return <span className="h-3.5 w-px shrink-0 bg-navy-200" />;
}
