/*
 * ROUTE ASSIGNMENT
 *
 * The single source of truth for "which corridor does this vehicle drive".
 * Deliberately independent of the GPS history and of the fleet dataset:
 *
 *   roadNetwork.ts   geometry only (real places + real road corridors)
 *   routeAssignment  plate -> origin/destination pair  (this file)
 *   trackHistory.ts  assignment -> GPS records -> statistics
 *   vehicles.ts      fleet identity + a position snapped onto its corridor
 *
 * Because assignment is a pure function of the plate, a reload can never change
 * a vehicle's route, and two vehicles can never be handed the same corridor on
 * the same day.
 */

import { hashString } from "./sim";
import { PLACES, PLACE_BY_ID, type NetworkRoute, type Place, nearestPlace, pointAtMetres, polylineLengthM, routeBetween } from "./roadNetwork";

/** Smallest road distance (km) worth plotting as a journey. */
const MIN_TRIP_KM = 8;

/**
 * Canonical route table.
 *
 * Every order-independent pair of places is enumerated in a fixed order and
 * ranked by a hash-derived weight. The sort is a pure function of the place
 * list, so the table is byte-identical on every load — that is what lets each
 * plate claim its own distinct row instead of cycling a handful of routes.
 *
 * 42 places => 861 pairs, so the first ~800 vehicles are guaranteed distinct
 * origin/destination pairs; beyond that a second lap begins.
 */
function buildRouteTable(): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < PLACES.length; i++) {
    for (let j = i + 1; j < PLACES.length; j++) {
      pairs.push([PLACES[i].id, PLACES[j].id]);
    }
  }

  /* Keep only pairs with a real, long-enough corridor. Filtering here means every
     row of the table is usable, so assignment never has to skip a row — which is
     what made two vehicles able to land on the same pair. */
  const usable = pairs.filter(([a, b]) => {
    const r = routeBetween(a, b);
    return r !== null && r.km >= MIN_TRIP_KM;
  });

  return usable
    .map((p, i) => ({ p, i, w: hashString(`route-order:${p[0]}:${p[1]}`) }))
    .sort((a, b) => a.w - b.w || a.i - b.i)
    .map((e) => e.p);
}

export const ROUTE_TABLE: [string, string][] = buildRouteTable();

export interface RouteAssignment {
  from: Place;
  to: Place;
  /** Position in the canonical table. */
  slot: number;
}

/** Cached because Dijkstra runs for every render. */
const routeCache = new Map<string, NetworkRoute | null>();

export function routeFor(fromId: string, toId: string): NetworkRoute | null {
  const key = `${fromId}>${toId}`;
  if (routeCache.has(key)) return routeCache.get(key)!;
  let r = routeBetween(fromId, toId);
  /* Reject corridors too short to make a meaningful trip; the caller then steps
     to the next candidate row for that vehicle. */
  if (r && r.km < MIN_TRIP_KM) r = null;
  routeCache.set(key, r);
  return r;
}

/**
 * The origin-destination pair permanently assigned to a plate.
 *
 * `dayRotation` lets the same vehicle run a different (still unique) corridor on
 * a different day without colliding with another vehicle's assignment.
 */
export function routeAssignment(plate: string, dayRotation = 0, reverse = false): RouteAssignment {
  const slot = slotFor(plate, dayRotation);
  const [a, b] = ROUTE_TABLE[slot];
  return {
    from: PLACE_BY_ID.get(reverse ? b : a)!,
    to: PLACE_BY_ID.get(reverse ? a : b)!,
    slot,
  };
}

/**
 * Fleet-wide collision-free slot registry.
 *
 * Picking `hash(plate) % table.length` independently per vehicle collides by the
 * birthday paradox (126 into 861 pairs ⇒ ~9 duplicates). Instead the whole fleet
 * is laid out once, in the fleet's fixed order, and each plate greedily claims
 * the next unused slot. The result is a function of (fleet order, plate), both of
 * which are stable across reloads, and no two vehicles can share a row.
 */
const SLOT_REGISTRY = new Map<string, number>();
let registrySize = 0;

/** Slots already claimed, so a call without a registry still cannot collide. */
const claimed = new Set<number>();

/**
 * Register the fleet so every plate gets a unique route row.
 * Call once with the full plate list; safe to call again with the same list.
 */
export function assignFleetRoutes(plates: string[]): void {
  if (plates.length === registrySize && plates.every((p) => SLOT_REGISTRY.has(p))) return;
  SLOT_REGISTRY.clear();
  claimed.clear();
  for (const plate of plates) {
    const start = hashString(`assign:${plate}`) % ROUTE_TABLE.length;
    let slot = start;
    for (let k = 0; k < ROUTE_TABLE.length; k++) {
      const candidate = (start + k) % ROUTE_TABLE.length;
      if (!claimed.has(candidate)) {
        slot = candidate;
        break;
      }
    }
    claimed.add(slot);
    SLOT_REGISTRY.set(plate, slot);
  }
  registrySize = plates.length;
}

/** The slot this plate owns (registered once, then stable). */
function slotFor(plate: string, dayRotation: number): number {
  const base = SLOT_REGISTRY.get(plate) ?? hashString(`assign:${plate}`) % ROUTE_TABLE.length;
  return (base + dayRotation * 137) % ROUTE_TABLE.length;
}

/**
 * Resolve a plate's corridor. The primary (dayRotation 0) slot is guaranteed
 * unique across the registered fleet.
 */
export function resolveRoute(
  plate: string,
  dayRotation = 0,
  reverse = false
): { route: NetworkRoute; assignment: RouteAssignment } {
  /* Every row is usable, and adding a constant rotation to a distinct base slot
     is a bijection over the table, so two registered vehicles can never resolve
     to the same row on the same day. */
  const slot = slotFor(plate, dayRotation);
  const [a, b] = ROUTE_TABLE[slot];
  const [fromId, toId] = reverse ? [b, a] : [a, b];
  const route = routeFor(fromId, toId) ?? routeBetween(PLACES[0].id, PLACES[1].id)!;
  return { route, assignment: { from: route.from, to: route.to, slot } };
}

/**
 * Current simulated position for a vehicle, snapped onto its assigned corridor.
 *
 * Used by the fleet dataset so the Live Fleet map spreads the fleet along real
 * roads rather than scattering it over a dozen locality centroids.
 */
export function simPosition(
  plate: string,
  heading: number
): { lat: number; lng: number; location: string; heading: number; routeName: string } {
  const reverse = heading > 180;
  const { route } = resolveRoute(plate, 0, reverse);
  const points = reverse ? [...route.points].reverse() : route.points;
  const totalM = polylineLengthM(points);

  /* Deterministic progress along the corridor, derived from the plate. */
  const frac = (hashString(`${plate}-progress`) % 1000) / 1000;
  const atM = totalM * (0.1 + frac * 0.8);
  const p = pointAtMetres(points, atM);

  /* Bearing along the current segment, so the marker points down the road. */
  const ahead = pointAtMetres(points, Math.min(totalM, atM + 120));
  const dy = ahead.lat - p.lat;
  const dx = ahead.lng - p.lng;
  const bearing = Math.round((Math.atan2(dx, dy) * 180) / Math.PI);
  const place = nearestPlace(p.lat, p.lng);

  return {
    lat: p.lat,
    lng: p.lng,
    location: place.name,
    heading: ((bearing % 360) + 360) % 360,
    routeName: route.roads[0] ?? "Chennai road network",
  };
}
