import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import type { MediaRow } from "@/data/vehicleDetails";
import { DEFAULT_LAYERS, FleetMap, type MapAnchor, type MapLayers } from "@/components/live/FleetMap";
import { VehicleInfoPanel } from "@/components/live/VehicleInfoPanel";
import { VehiclePopup } from "@/components/live/VehiclePopup";
import { VehicleSidebar } from "@/components/live/VehicleSidebar";
import { LiveVideoDialog, SendCommandDialog } from "@/components/live/DemoDialogs";

interface VideoState {
  open: boolean;
  mode: "live" | "playback";
  clip?: string;
}

export default function LiveFleetPage() {
  const { vehicles, selectedVehicle, selectVehicle } = useFleet();
  const navigate = useNavigate();
  const vehicle = selectedVehicle ?? vehicles[0];

  const [layers, setLayers] = useState<MapLayers>(DEFAULT_LAYERS);
  const [trackOn, setTrackOn] = useState(false);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [popupOpen, setPopupOpen] = useState(true);
  const [recenterKey, setRecenterKey] = useState(0);
  const [video, setVideo] = useState<VideoState>({ open: false, mode: "live" });
  const [commandOpen, setCommandOpen] = useState(false);

  /** Marker selection: show that vehicle's card and re-centre on it. */
  const handleSelect = (plate: string) => {
    if (plate !== vehicle?.plate) setRecenterKey((k) => k + 1);
    selectVehicle(plate);
    setPopupOpen(true);
  };

  /*
   * The sidebar selects through the shared context, so watch the selection
   * instead of relying on callbacks: any selection change (or re-selecting the
   * same vehicle after the card was closed) brings the card back and re-centres.
   */
  const selectedPlate = selectedVehicle?.plate ?? null;
  const lastSelected = useRef(selectedPlate);
  useEffect(() => {
    if (lastSelected.current === selectedPlate) return;
    lastSelected.current = selectedPlate;
    setPopupOpen(true);
    setRecenterKey((k) => k + 1);
  }, [selectedPlate]);

  const handleShowDetails = () => {
    setRecenterKey((k) => k + 1);
    setPopupOpen(true);
  };

  if (!vehicle) return null;

  const anchor: MapAnchor | null = popupOpen ? { plate: vehicle.plate, lat: vehicle.lat, lng: vehicle.lng } : null;

  return (
    <div className="flex h-full min-h-0">
      <VehicleSidebar collapsed={sidebarCollapsed} onToggleCollapsed={() => setSidebarCollapsed((value) => !value)} />

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1">
          <FleetMap
            vehicles={vehicles}
            selected={vehicle}
            layers={layers}
            onLayersChange={setLayers}
            trackOn={trackOn}
            onSelect={handleSelect}
            anchor={anchor}
            recenterKey={recenterKey}
            overlay={
              popupOpen ? (
                <VehiclePopup
                  vehicle={vehicle}
                  trackOn={trackOn}
                  historyOn={layers.history}
                  onClose={() => setPopupOpen(false)}
                  onLiveVideo={() => setVideo({ open: true, mode: "live" })}
                  onPlayback={() => navigate(`/playback?plate=${vehicle.plate}`)}
                  onToggleTrack={() => setTrackOn((t) => !t)}
                  onToggleHistory={() => setLayers((l) => ({ ...l, history: !l.history }))}
                  onSendCommand={() => setCommandOpen(true)}
                />
              ) : null
            }
          />
          {sidebarCollapsed&&<button type="button" onClick={()=>setSidebarCollapsed(false)} aria-label="Expand vehicle sidebar" title="Show vehicle list" className="absolute left-0 top-1/2 z-[900] flex h-12 w-7 -translate-y-1/2 items-center justify-center rounded-r border border-l-0 border-navy-200 bg-white/95 text-navy-700 shadow-md hover:bg-white"><ChevronRight className="size-4"/></button>}
        </div>

        <VehicleInfoPanel
          vehicle={vehicle}
          collapsed={panelCollapsed}
          onToggleCollapsed={() => setPanelCollapsed((c) => !c)}
          onShowDetails={handleShowDetails}
          onPlayMedia={(row: MediaRow) =>
            setVideo({ open: true, mode: "playback", clip: `${row.channel} · ${row.start} · ${row.type}` })
          }
        />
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
