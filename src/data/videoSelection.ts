import type { Vehicle } from "@/types/fleet";

/*
 * SELECTED VEHICLE CONTEXT
 *
 * One scope object shared by the navigator, the video wall, the map and all three
 * information-panel tabs. Nothing keeps its own idea of "the selected vehicle" —
 * they all read this, which is what stops the bottom panel from disagreeing with
 * the sidebar.
 *
 * `plates` is resolved from the vehicle list at the page level (see
 * `resolveScope`) so consumers never have to re-derive it.
 */

export interface VehicleScope {
  /** The vehicle rows in scope. Empty means "nothing selected". */
  plates: string[];
  /** True when the operator ticked more than one vehicle. */
  multi: boolean;
}

export const EMPTY_SCOPE: VehicleScope = { plates: [], multi: false };

/** First plate in scope, or null — the single-vehicle tabs use this. */
export function primaryPlate(scope: VehicleScope): string | null {
  return scope.plates[0] ?? null;
}

export function scopeVehicles(vehicles: Vehicle[], scope: VehicleScope): Vehicle[] {
  if (scope.plates.length === 0) return [];
  const wanted = new Set(scope.plates);
  return vehicles.filter((v) => wanted.has(v.plate));
}

/** Label for the panel: "3 vehicles selected" vs the plate itself. */
export function scopeLabel(vehicles: Vehicle[], scope: VehicleScope): string {
  if (scope.plates.length === 0) return "No vehicle selected";
  if (scope.multi) return `${scope.plates.length} vehicles selected`;
  const v = vehicles.find((x) => x.plate === scope.plates[0]);
  return v ? `${v.plate} | ${v.company.toUpperCase()} | ${v.type}` : scope.plates[0];
}
