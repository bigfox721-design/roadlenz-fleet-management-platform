import { useState } from "react";
import { ChevronUp } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import type { MediaRow } from "@/data/vehicleDetails";
import { DEFAULT_LAYERS, FleetMap, type MapLayers } from "@/components/live/FleetMap";
import { VehicleInfoPanel } from "@/components/live/VehicleInfoPanel";
import { VehicleSidebar } from "@/components/live/VehicleSidebar";
import { LiveVideoDialog, SendCommandDialog } from "@/components/live/DemoDialogs";
import { STATUS_META } from "@/lib/status";

interface VideoState {
  open: boolean;
  mode: "live" | "playback";
  clip?: string;
}

export default function LiveFleetPage() {
  const { vehicles, selectedVehicle, selectVehicle } = useFleet();
  const vehicle = selectedVehicle ?? vehicles[0];

  const [layers, setLayers] = useState<MapLayers>(DEFAULT_LAYERS);
  const [trackOn, setTrackOn] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [video, setVideo] = useState<VideoState>({ open: false, mode: "live" });
  const [commandOpen, setCommandOpen] = useState(false);

  if (!vehicle) return null;

  return (
    <div className="flex h-full min-h-0">
      <VehicleSidebar />

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1">
          <FleetMap
            vehicles={vehicles}
            selected={vehicle}
            layers={layers}
            onLayersChange={setLayers}
            trackOn={trackOn}
            onSelect={(plate) => selectVehicle(plate)}
          />
        </div>

        {panelOpen ? (
          <VehicleInfoPanel
            vehicle={vehicle}
            onClose={() => setPanelOpen(false)}
            trackOn={trackOn}
            onToggleTrack={() => setTrackOn((t) => !t)}
            historyOn={layers.history}
            onToggleHistory={() => setLayers((l) => ({ ...l, history: !l.history }))}
            onLiveVideo={() => setVideo({ open: true, mode: "live" })}
            onPlayMedia={(row: MediaRow) => setVideo({ open: true, mode: "playback", clip: `${row.channel} · ${row.start} · ${row.type}` })}
            onSendCommand={() => setCommandOpen(true)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            className="flex h-8 shrink-0 items-center justify-between border-t border-navy-200 bg-white px-3 text-xs hover:bg-navy-50"
          >
            <span className="flex items-center gap-2">
              <span className={`size-1.5 rounded-full ${STATUS_META[vehicle.status].dot}`} />
              <span className="font-semibold text-navy-900">{vehicle.plate}</span>
              <span className="text-navy-500">Vehicle information panel</span>
            </span>
            <span className="flex items-center gap-1 font-semibold text-electric-600">
              Show panel <ChevronUp className="size-3.5" />
            </span>
          </button>
        )}
      </section>

      <LiveVideoDialog
        open={video.open}
        onOpenChange={(open) => setVideo((v) => ({ ...v, open }))}
        vehicle={vehicle}
        mode={video.mode}
        clip={video.clip}
      />
      <SendCommandDialog open={commandOpen} onOpenChange={setCommandOpen} vehicle={vehicle} />
    </div>
  );
}
