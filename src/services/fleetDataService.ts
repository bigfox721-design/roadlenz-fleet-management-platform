import { INITIAL_VEHICLES } from "@/data/vehicles";
import type { Vehicle } from "@/types/fleet";

/** Data-source boundary for the UI. A future API adapter can implement this interface; this demo intentionally makes no network calls. */
export interface FleetDataSource {
  loadInitialVehicles(): Vehicle[];
}

/** Shared, deterministic fleet fixture used across every module in the demo. */
export const demoFleetDataSource: FleetDataSource = {
  loadInitialVehicles: () => INITIAL_VEHICLES.map((vehicle) => ({ ...vehicle, cameras: [...vehicle.cameras] })),
};
