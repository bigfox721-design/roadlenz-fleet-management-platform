import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { MediaRow } from "@/data/vehicleDetails";
import type { Vehicle } from "@/types/fleet";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VEHICLE_TABS, VehicleTabBody } from "@/components/live/VehicleTabs";

interface VehicleInfoPanelProps {
  vehicle: Vehicle;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Re-opens the floating vehicle card if the operator has closed it. */
  onShowDetails: () => void;
  onPlayMedia: (row: MediaRow) => void;
}

/**
 * Bottom-docked tabbed information panel for the selected vehicle.
 *
 * Docked directly below the map and independent of the floating vehicle card:
 * switching tabs never changes the selection, and collapsing or closing the
 * card never hides this panel.
 */
export function VehicleInfoPanel({ vehicle: v, collapsed, onToggleCollapsed, onShowDetails, onPlayMedia }: VehicleInfoPanelProps) {
  const [activeTab, setActiveTab] = useState<string>("overview");
  if (collapsed) {
    return (
      <div className="flex h-9 shrink-0 items-center justify-between border-t border-navy-200 bg-white px-3">
        <span className="flex min-w-0 items-center gap-2">
          <span className="font-semibold tracking-wide text-navy-900">{v.plate}</span>
          <StatusBadge status={v.status} />
          <span className="truncate text-xs text-navy-500">
            {v.type} · {v.location}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <Button variant="link" size="xs" onClick={onShowDetails} className="font-semibold">
            Vehicle card
          </Button>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={false}
            aria-label="Expand vehicle information panel"
            title="Expand panel"
            className="flex size-6 items-center justify-center rounded text-navy-600 hover:bg-navy-100 hover:text-navy-900"
          >
            <ChevronUp className="size-4" />
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className="max-h-[212px] shrink-0 border-t border-navy-200 bg-white">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col">
        {/* Tab row: horizontally arranged tabs with the panel collapse control */}
        <div className="flex h-8 shrink-0 items-center justify-between border-b border-navy-100 px-2">
          <TabsList className="border-b-0">
            {VEHICLE_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="h-8 px-2">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded
            aria-label="Collapse vehicle information panel"
            title="Collapse panel"
            className="flex size-6 shrink-0 items-center justify-center rounded text-navy-600 hover:bg-navy-100 hover:text-navy-900"
          >
            <ChevronDown className="size-4" />
          </button>
        </div>

        {VEHICLE_TABS.map((t) => (
          <TabsContent
            key={t.value}
            value={t.value}
            className="scroll-thin max-h-[176px] overflow-auto px-2.5 py-1.5 focus-visible:outline-none"
          >
            <VehicleTabBody tab={t.value} vehicle={v} onPlayMedia={onPlayMedia} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
