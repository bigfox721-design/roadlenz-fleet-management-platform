import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type MapProviderId = "osm" | "osm-hot" | "topo" | "esri-imagery";
export interface MapProviderConfig { id: MapProviderId; label: string; url: string; attribution: string; maxZoom: number }

/** Shared tile-provider registry used by both Live Fleet and Track. */
export const MAP_PROVIDERS: MapProviderConfig[] = [
  { id: "osm", label: "OpenStreetMap", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19 },
  { id: "osm-hot", label: "OSM HOT", url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Tiles style by <a href="https://www.hotosm.org/">Humanitarian OpenStreetMap Team</a>', maxZoom: 19 },
  { id: "topo", label: "Topo", url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM · Map style: <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)', maxZoom: 17 },
  { id: "esri-imagery", label: "Esri Imagery", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community', maxZoom: 19 },
];

export function MapProviderSelector({ value, onChange, compact = false }: { value: MapProviderId; onChange: (id: MapProviderId) => void; compact?: boolean }) {
  const selected = MAP_PROVIDERS.find((item) => item.id === value) ?? MAP_PROVIDERS[0];
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="sm" className={`gap-2 bg-white shadow-sm ${compact ? "h-7 px-2" : "h-8"}`} aria-label={`Map Provider: ${selected.label}`}>
        <span className="text-xs text-navy-500">Map Provider</span><span className="max-w-28 truncate text-xs font-semibold text-navy-900">{selected.label}</span><ChevronDown className="size-3.5 text-navy-500" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-56">
      <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-navy-500">Available map styles</DropdownMenuLabel>
      {MAP_PROVIDERS.map((item) => <DropdownMenuItem key={item.id} onSelect={() => onChange(item.id)} className="flex cursor-pointer items-center justify-between gap-3 text-xs">
        <span>{item.label}</span>{value === item.id && <Check className="size-3.5 text-teal-700" />}
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
