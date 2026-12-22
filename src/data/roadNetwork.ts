/*
 * CHENNAI ROAD NETWORK (SIMULATED GEOMETRY, REAL LOCATIONS)
 *
 * Every node is a real locality, junction or highway interchange in Chennai and
 * the surrounding districts. Every edge is a named real road corridor whose
 * vertices are surveyed points along that road, in travel order.
 *
 * WHY A GRAPH
 *
 * A journey is an origin-destination pair, and the geometry between them is a
 * path through this network found by Dijkstra over real road distances. That is
 * what makes the routes road-following rather than straight lines: two vehicles
 * sharing the Chennai→Mahabalipuram corridor still differ, because each takes
 * the actual ECR/OMR/GST combination that connects its own two endpoints, and
 * samples its own fixes along it.
 *
 * The network is deliberately over-connected (radial highways plus the Chennai
 * bypass and the outer suburban roads) so that 126 vehicles can each be assigned
 * a distinct, geographically spread origin → destination pair.
 *
 * Coordinates are approximate survey points for each locality/road junction,
 * accurate to a few hundred metres — enough for a fleet-monitoring overview at
 * Chennai scale. When a real routing service (OSRM / OpenRouteService /
 * MapMyIndia) is connected, replace `routeBetween()` with that HTTP call and the
 * rest of the pipeline is unchanged.
 */

import { haversineKm, type LatLng } from "./sim";

export interface Place {
  /** URL-safe id, used in route assignment keys. */
  id: string;
  name: string;
  /** District / zone label shown in the UI. */
  district: string;
  lat: number;
  lng: number;
}

/**
 * Real localities across Chennai city and the surrounding districts.
 * Spread from Ennore in the north to Maraimalai Nagar in the south-west,
 * Thiruvallur / Sriperumbudur inland to the west, and Mahabalipuram on the coast.
 */
export const PLACES: Place[] = [
  /* ---- North Chennai / port & industrial belt ---- */
  { id: "ennore", name: "Ennore Port", district: "Chennai North", lat: 13.2295, lng: 80.3275 },
  { id: "thiruvottiyur", name: "Thiruvottiyur", district: "Chennai North", lat: 13.1642, lng: 80.3003 },
  { id: "madhavaram", name: "Madhavaram", district: "Chennai North", lat: 13.1481, lng: 80.2357 },
  { id: "perambur", name: "Perambur", district: "Chennai North", lat: 13.1145, lng: 80.2449 },
  { id: "chennai-port", name: "Chennai Port", district: "Chennai Central", lat: 13.1051, lng: 80.2947 },
  { id: "chennai-central", name: "Chennai Central", district: "Chennai Central", lat: 13.0827, lng: 80.2755 },
  { id: "royapuram", name: "Royapuram", district: "Chennai Central", lat: 13.1093, lng: 80.2933 },
  { id: "manali", name: "Manali", district: "Chennai North", lat: 13.1666, lng: 80.2601 },

  /* ---- Central / west Chennai ---- */
  { id: "anna-nagar", name: "Anna Nagar", district: "Chennai West", lat: 13.0850, lng: 80.2101 },
  { id: "koyambedu", name: "Koyambedu", district: "Chennai West", lat: 13.0734, lng: 80.1948 },
  { id: "aminjikarai", name: "Aminjikarai", district: "Chennai Central", lat: 13.0700, lng: 80.2274 },
  { id: "t-nagar", name: "T. Nagar", district: "Chennai Central", lat: 13.0418, lng: 80.2341 },
  { id: "egmore", name: "Egmore", district: "Chennai Central", lat: 13.0787, lng: 80.2611 },
  { id: "vadapalani", name: "Vadapalani", district: "Chennai West", lat: 13.0503, lng: 80.2121 },
  { id: "porur", name: "Porur", district: "Chennai West", lat: 13.0359, lng: 80.1574 },
  { id: "ambattur", name: "Ambattur", district: "Chennai West", lat: 13.1143, lng: 80.1548 },
  { id: "avadi", name: "Avadi", district: "Thiruvallur", lat: 13.1147, lng: 80.1008 },
  { id: "thirumazhisai", name: "Thirumazhisai", district: "Thiruvallur", lat: 13.0626, lng: 80.0492 },
  { id: "poonamallee", name: "Poonamallee", district: "Chennai West", lat: 13.0474, lng: 80.0943 },

  /* ---- South-west suburbs ---- */
  { id: "guindy", name: "Guindy", district: "Chennai South", lat: 13.0067, lng: 80.2129 },
  { id: "ekkatuthangal", name: "Ekkatuthangal", district: "Chennai South", lat: 13.0220, lng: 80.2035 },
  { id: "saint-thomas-mount", name: "St Thomas Mount", district: "Chennai South", lat: 13.0060, lng: 80.1980 },
  { id: "pallavaram", name: "Pallavaram", district: "Chengalpattu", lat: 12.9675, lng: 80.1502 },
  { id: "chromepet", name: "Chromepet", district: "Chengalpattu", lat: 12.9516, lng: 80.1462 },
  { id: "tambaram", name: "Tambaram", district: "Chengalpattu", lat: 12.9249, lng: 80.1275 },
  { id: "perungalathur", name: "Perungalathur", district: "Chengalpattu", lat: 12.9056, lng: 80.0925 },
  { id: "vandalur", name: "Vandalur", district: "Chengalpattu", lat: 12.8901, lng: 80.0823 },
  { id: "guduvancheri", name: "Guduvancheri", district: "Chengalpattu", lat: 12.8435, lng: 80.0602 },
  { id: "maraimalai-nagar", name: "Maraimalai Nagar", district: "Chengalpattu", lat: 12.7935, lng: 80.0255 },
  { id: "chengalpattu", name: "Chengalpattu", district: "Chengalpattu", lat: 12.6819, lng: 79.9888 },

  /* ---- South Chennai / IT corridor ---- */
  { id: "velachery", name: "Velachery", district: "Chennai South", lat: 12.9815, lng: 80.2180 },
  { id: "perungudi", name: "Perungudi", district: "Chennai South", lat: 12.9697, lng: 80.2452 },
  { id: "thiruvanmiyur", name: "Thiruvanmiyur", district: "Chennai South", lat: 12.9830, lng: 80.2594 },
  { id: "sholinganallur", name: "Sholinganallur", district: "Chennai South", lat: 12.9010, lng: 80.2279 },
  { id: "kelambakkam", name: "Kelambakkam", district: "Chengalpattu", lat: 12.7885, lng: 80.2220 },
  { id: "mahabalipuram", name: "Mahabalipuram", district: "Chengalpattu", lat: 12.6208, lng: 80.1945 },

  /* ---- Inland trunk roads ---- */
  { id: "sriperumbudur", name: "Sriperumbudur", district: "Kancheepuram", lat: 12.9675, lng: 79.9430 },
  { id: "oragadam", name: "Oragadam", district: "Kancheepuram", lat: 12.8280, lng: 79.9480 },
  { id: "kanchipuram", name: "Kanchipuram", district: "Kancheepuram", lat: 12.8342, lng: 79.7036 },
  { id: "thiruvallur", name: "Thiruvallur", district: "Thiruvallur", lat: 13.1231, lng: 79.9119 },
  { id: "minjur", name: "Minjur", district: "Thiruvallur", lat: 13.2792, lng: 80.2617 },
  { id: "red-hills", name: "Red Hills", district: "Thiruvallur", lat: 13.1850, lng: 80.1919 },
];

export const PLACE_BY_ID = new Map(PLACES.map((p) => [p.id, p]));

/** Nearest place to a coordinate — used to label stops and live positions. */
export function nearestPlace(lat: number, lng: number): Place {
  let best = PLACES[0];
  let bestD = Number.POSITIVE_INFINITY;
  for (const p of PLACES) {
    const d = haversineKm(lat, lng, p.lat, p.lng);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * One road corridor: a named road with its surveyed vertices, connecting two
 * places in {@link PLACES}. `via` are real townships/interchanges the road passes
 * through — they exist precisely so the polyline follows the road rather than
 * cutting across it.
 */
export interface RoadEdge {
  /** e.g. "GST Road (NH-45)" */
  road: string;
  from: string;
  to: string;
  /** Named intermediate points on the actual road, in travel order. */
  via: LatLng[];
}

const P = (id: string): LatLng => {
  const p = PLACE_BY_ID.get(id);
  if (!p) throw new Error(`Unknown place: ${id}`);
  return [p.lat, p.lng];
};

export const ROADS: RoadEdge[] = [
  /* ============ North–South arterial: GST Road / NH-45 ============ */
  {
    road: "GST Road (NH-45)",
    from: "koyambedu",
    to: "guindy",
    via: [P("vadapalani"), [13.0365, 80.2076], P("ekkatuthangal"), [13.0135, 80.2099]],
  },
  {
    road: "GST Road (NH-45)",
    from: "guindy",
    to: "saint-thomas-mount",
    via: [[13.0011, 80.2062]],
  },
  {
    road: "GST Road (NH-45)",
    from: "saint-thomas-mount",
    to: "pallavaram",
    via: [[12.9886, 80.1721], [12.9782, 80.1602]],
  },
  {
    road: "GST Road (NH-45)",
    from: "pallavaram",
    to: "chromepet",
    via: [[12.9582, 80.1481]],
  },
  {
    road: "GST Road (NH-45)",
    from: "chromepet",
    to: "tambaram",
    via: [[12.9372, 80.1367]],
  },
  {
    road: "GST Road (NH-45)",
    from: "tambaram",
    to: "perungalathur",
    via: [[12.9142, 80.1093]],
  },
  {
    road: "GST Road (NH-45)",
    from: "perungalathur",
    to: "vandalur",
    via: [[12.8972, 80.0861]],
  },
  {
    road: "GST Road (NH-45)",
    from: "vandalur",
    to: "guduvancheri",
    via: [[12.8662, 80.0702]],
  },
  {
    road: "GST Road (NH-45)",
    from: "guduvancheri",
    to: "maraimalai-nagar",
    via: [[12.8212, 80.0421], [12.8062, 80.0331]],
  },
  {
    road: "GST Road (NH-45)",
    from: "maraimalai-nagar",
    to: "chengalpattu",
    via: [[12.7602, 80.0102], [12.7311, 80.0102], [12.7032, 79.9962]],
  },

  /* ============ Inner Ring / bypass west ============ */
  {
    road: "Inner Ring Road",
    from: "koyambedu",
    to: "porur",
    via: [[13.0562, 80.1817], [13.0431, 80.1698]],
  },
  {
    road: "Mount–Poonamallee Road",
    from: "porur",
    to: "poonamallee",
    via: [[13.0412, 80.1312], [13.0441, 80.1121]],
  },
  {
    road: "Mount–Poonamallee Road",
    from: "guindy",
    to: "porur",
    via: [[12.9985, 80.1891], [13.0172, 80.1729]],
  },
  {
    road: "Poonamallee Bypass (NH-48)",
    from: "poonamallee",
    to: "thirumazhisai",
    via: [[13.0556, 80.0702]],
  },
  {
    road: "NH-48 (Bangalore Highway)",
    from: "thirumazhisai",
    to: "sriperumbudur",
    via: [[13.0302, 80.0031], [12.9962, 79.9702]],
  },
  {
    road: "NH-48 (Bangalore Highway)",
    from: "sriperumbudur",
    to: "kanchipuram",
    via: [[12.9402, 79.8901], [12.8872, 79.8122], [12.8552, 79.7521]],
  },

  /* ============ West: Ambattur / Avadi / Thiruvallur ============ */
  {
    road: "Inner Ring Road",
    from: "koyambedu",
    to: "ambattur",
    via: [[13.0862, 80.1876], [13.0981, 80.1712]],
  },
  {
    road: "CTH Road (NH-205)",
    from: "ambattur",
    to: "avadi",
    via: [[13.1152, 80.1291], [13.1162, 80.1122]],
  },
  {
    road: "CTH Road (NH-205)",
    from: "avadi",
    to: "thiruvallur",
    via: [[13.1191, 80.0721], [13.1212, 80.0331], [13.1225, 79.9702]],
  },
  {
    road: "Avadi–Red Hills Road",
    from: "avadi",
    to: "red-hills",
    via: [[13.1401, 80.1252], [13.1652, 80.1581]],
  },

  /* ============ North: Ennore / Minjur / Red Hills ============ */
  {
    road: "Ennore Expressway / TRT",
    from: "madhavaram",
    to: "thiruvottiyur",
    via: [[13.1552, 80.2812], [13.1602, 80.2921]],
  },
  {
    road: "Ennore Port Road",
    from: "thiruvottiyur",
    to: "ennore",
    via: [[13.1881, 80.3102], [13.2112, 80.3201]],
  },
  {
    road: "Ennore Port Road",
    from: "ennore",
    to: "minjur",
    via: [[13.2502, 80.3002], [13.2662, 80.2792]],
  },
  {
    road: "Thiruvottiyur–Minjur Road",
    from: "thiruvottiyur",
    to: "minjur",
    via: [[13.2052, 80.2791]],
  },
  {
    road: "GNT Road (NH-16)",
    from: "madhavaram",
    to: "red-hills",
    via: [[13.1612, 80.2202], [13.1742, 80.2032]],
  },
  {
    road: "GNT Road (NH-16)",
    from: "red-hills",
    to: "minjur",
    via: [[13.2152, 80.2252], [13.2452, 80.2421]],
  },
  {
    road: "GNT Road (NH-16)",
    from: "chennai-central",
    to: "madhavaram",
    via: [[13.0962, 80.2802], [13.1102, 80.2652], P("perambur"), [13.1332, 80.2492], P("manali")],
  },
  {
    road: "Konnur High Road",
    from: "chennai-central",
    to: "perambur",
    via: [[13.0932, 80.2602], [13.1021, 80.2521]],
  },
  {
    road: "Inner Ring Road",
    from: "koyambedu",
    to: "madhavaram",
    via: [[13.0852, 80.2112], [13.1002, 80.2201], [13.1202, 80.2262], [13.1352, 80.2302]],
  },

  /* ============ Central Chennai links ============ */
  {
    road: "Poonamallee High Road (NH-48)",
    from: "koyambedu",
    to: "egmore",
    via: [P("aminjikarai"), [13.0752, 80.2402], [13.0782, 80.2512]],
  },
  {
    road: "Poonamallee High Road (NH-48)",
    from: "egmore",
    to: "chennai-central",
    via: [[13.0802, 80.2681]],
  },
  {
    road: "Anna Salai (Mount Road)",
    from: "egmore",
    to: "t-nagar",
    via: [[13.0682, 80.2542], [13.0552, 80.2462]],
  },
  {
    road: "Kamaraj Salai (ECR link)",
    from: "t-nagar",
    to: "thiruvanmiyur",
    via: [[13.0332, 80.2412], [13.0122, 80.2512], [12.9982, 80.2561], [12.9872, 80.2582]],
  },
  {
    road: "Rajiv Gandhi Salai (OMR) link",
    from: "guindy",
    to: "perungudi",
    via: [[12.9925, 80.2302], [12.9802, 80.2391]],
  },
  {
    road: "Jawaharlal Nehru Salai (100 Feet Road)",
    from: "vadapalani",
    to: "t-nagar",
    via: [[13.0452, 80.2192], [13.0402, 80.2282]],
  },
  {
    road: "Anna Nagar link",
    from: "anna-nagar",
    to: "koyambedu",
    via: [[13.0792, 80.2012]],
  },
  {
    road: "Anna Nagar link",
    from: "anna-nagar",
    to: "ambattur",
    via: [[13.0972, 80.1801], [13.1052, 80.1662]],
  },
  {
    road: "Port access road",
    from: "chennai-central",
    to: "chennai-port",
    via: [[13.0912, 80.2852], [13.0982, 80.2912]],
  },
  {
    road: "Royapuram Port Road",
    from: "royapuram",
    to: "chennai-port",
    via: [[13.1072, 80.2952]],
  },
  {
    road: "Royapuram link",
    from: "chennai-central",
    to: "royapuram",
    via: [[13.0952, 80.2842]],
  },

  /* ============ South: Velachery / OMR / ECR ============ */
  {
    road: "Velachery Road",
    from: "guindy",
    to: "velachery",
    via: [[12.9932, 80.2202], [12.9862, 80.2181]],
  },
  {
    road: "Inner Ring Road south",
    from: "velachery",
    to: "pallavaram",
    via: [[12.9712, 80.1962], [12.9642, 80.1762]],
  },
  {
    road: "Rajiv Gandhi Salai (OMR)",
    from: "perungudi",
    to: "sholinganallur",
    via: [[12.9552, 80.2431], [12.9352, 80.2362], [12.9172, 80.2292]],
  },
  {
    road: "Rajiv Gandhi Salai (OMR)",
    from: "sholinganallur",
    to: "kelambakkam",
    via: [[12.8802, 80.2252], [12.8502, 80.2212], [12.8182, 80.2202]],
  },
  {
    road: "OMR–GST link",
    from: "sholinganallur",
    to: "guduvancheri",
    via: [[12.8742, 80.1812], [12.8602, 80.1202], [12.8512, 80.0901]],
  },
  {
    road: "East Coast Road (SH-49)",
    from: "thiruvanmiyur",
    to: "mahabalipuram",
    via: [[12.9412, 80.2632], [12.9012, 80.2572], [12.8602, 80.2452], [12.8202, 80.2401], [12.7652, 80.2402], [12.7202, 80.2342], [12.6702, 80.2102]],
  },
  {
    road: "ECR–OMR cross road",
    from: "kelambakkam",
    to: "mahabalipuram",
    via: [[12.7602, 80.2302], [12.7052, 80.2152], [12.6502, 80.1992]],
  },
  {
    road: "OMR IT corridor",
    from: "velachery",
    to: "perungudi",
    via: [[12.9752, 80.2312], [12.9702, 80.2401]],
  },

  /* ============ Central grid links (remove dead-end spurs) ============ */
  {
    road: "Vadapalani–Guindy link (JN Salai)",
    from: "vadapalani",
    to: "guindy",
    via: [[13.0392, 80.2102], [13.0242, 80.2112], [13.0142, 80.2121]],
  },
  {
    road: "Ekkatuthangal–Guindy link",
    from: "ekkatuthangal",
    to: "guindy",
    via: [[13.0142, 80.2072]],
  },
  {
    road: "Perambur–Madhavaram Road",
    from: "perambur",
    to: "madhavaram",
    via: [[13.1252, 80.2432], [13.1382, 80.2392]],
  },
  {
    road: "Manali–Perambur link",
    from: "manali",
    to: "perambur",
    via: [[13.1402, 80.2532]],
  },
  {
    road: "Aminjikarai–Koyambedu link",
    from: "aminjikarai",
    to: "koyambedu",
    via: [[13.0722, 80.2112]],
  },
  {
    road: "Velachery–Thiruvanmiyur Road",
    from: "velachery",
    to: "thiruvanmiyur",
    via: [[12.9822, 80.2372], [12.9832, 80.2492]],
  },
  {
    road: "T. Nagar–Guindy link",
    from: "t-nagar",
    to: "guindy",
    via: [[13.0332, 80.2262], [13.0192, 80.2182]],
  },

  /* ============ Inland / industrial belt ============ */
  {
    road: "GST–Oragadam link",
    from: "maraimalai-nagar",
    to: "oragadam",
    via: [[12.8102, 79.9952], [12.8192, 79.9702]],
  },
  {
    road: "Oragadam–Kanchipuram Road",
    from: "oragadam",
    to: "kanchipuram",
    via: [[12.8292, 79.9002], [12.8322, 79.8502], [12.8332, 79.7902]],
  },
  {
    road: "Sriperumbudur–Kanchipuram Road",
    from: "sriperumbudur",
    to: "oragadam",
    via: [[12.9102, 79.9312], [12.8702, 79.9402]],
  },
  {
    road: "Oragadam–Chengalpattu link",
    from: "oragadam",
    to: "chengalpattu",
    via: [[12.7801, 79.9602], [12.7252, 79.9752]],
  },
  {
    road: "Thiruvallur–Sriperumbudur Road",
    from: "thiruvallur",
    to: "sriperumbudur",
    via: [[13.0702, 79.9002], [13.0152, 79.9202]],
  },
  {
    road: "Poonamallee–Thiruvallur Road",
    from: "poonamallee",
    to: "thiruvallur",
    via: [[13.0702, 80.0402], [13.1002, 79.9802], [13.1121, 79.9402]],
  },
  /* ============ Junction links (promote real localities to network nodes) ============ */
  {
    road: "Manali–Madhavaram Road",
    from: "manali",
    to: "madhavaram",
    via: [[13.1582, 80.2462]],
  },
  {
    road: "Aminjikarai–T. Nagar link",
    from: "aminjikarai",
    to: "t-nagar",
    via: [[13.0592, 80.2302], [13.0492, 80.2322]],
  },
  {
    road: "Ekkatuthangal–Velachery Road",
    from: "ekkatuthangal",
    to: "velachery",
    via: [[13.0092, 80.2102], [12.9952, 80.2152]],
  },
  {
    road: "Chengalpattu–Kanchipuram Road",
    from: "chengalpattu",
    to: "kanchipuram",
    via: [[12.7182, 79.9202], [12.7652, 79.8302], [12.8002, 79.7602]],
  },
];

/* ------------------------------------------------------------------ */
/* Graph                                                               */
/* ------------------------------------------------------------------ */

interface Adjacent {
  to: string;
  /** km */
  km: number;
  road: string;
  /** Full vertex list from `from` to `to`, inclusive. */
  points: LatLng[];
}

/** Undirected adjacency list; an edge is traversable in both directions. */
export const ADJACENCY: Map<string, Adjacent[]> = (() => {
  const map = new Map<string, Adjacent[]>();

  const add = (fromId: string, toId: string, road: string, points: LatLng[]) => {
    let km = 0;
    for (let i = 1; i < points.length; i++) {
      km += haversineKm(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
    }
    if (!map.has(fromId)) map.set(fromId, []);
    if (!map.has(toId)) map.set(toId, []);
    map.get(fromId)!.push({ to: toId, km, road, points });
    map.get(toId)!.push({ to: fromId, km, road, points: [...points].reverse() });
  };

  for (const e of ROADS) {
    const a = P(e.from);
    const b = P(e.to);
    add(e.from, e.to, e.road, [a, ...e.via, b]);
  }
  return map;
})();

/** Road distance (km) and vertices between two places, via Dijkstra. */
export interface NetworkRoute {
  from: Place;
  to: Place;
  /** Total road distance in km. */
  km: number;
  /** Polyline vertices in travel order, origin first. */
  points: LatLng[];
  /** Named roads used, in travel order. */
  roads: string[];
}

interface Leg {
  to: string;
  km: number;
  road: string;
  points: LatLng[];
}

/**
 * Shortest road path between two places.
 *
 * Dijkstra over {@link ADJACENCY} using real road distances, so the result is
 * the actual driving corridor (e.g. Koyambedu→Mahabalipuram leaves via Guindy
 * and takes the ECR rather than cutting across the city).
 */
export function routeBetween(fromId: string, toId: string): NetworkRoute | null {
  const from = PLACE_BY_ID.get(fromId);
  const to = PLACE_BY_ID.get(toId);
  if (!from || !to || fromId === toId) return null;

  const dist = new Map<string, number>([[fromId, 0]]);
  const prev = new Map<string, Leg>();
  const done = new Set<string>();
  const queue = new Set<string>([fromId]);

  while (queue.size > 0) {
    /* Pick the closest unsettled node. The graph is small (~45 nodes), so a
       linear scan is cheaper than maintaining a heap. */
    let current: string | null = null;
    let best = Number.POSITIVE_INFINITY;
    for (const id of queue) {
      const d = dist.get(id) ?? Number.POSITIVE_INFINITY;
      if (d < best) {
        best = d;
        current = id;
      }
    }
    if (current === null) break;
    queue.delete(current);
    done.add(current);
    if (current === toId) break;

    for (const edge of ADJACENCY.get(current) ?? []) {
      if (done.has(edge.to)) continue;
      const nd = best + edge.km;
      if (nd < (dist.get(edge.to) ?? Number.POSITIVE_INFINITY) - 1e-9) {
        dist.set(edge.to, nd);
        prev.set(edge.to, { to: current, km: edge.km, road: edge.road, points: edge.points });
        queue.add(edge.to);
      }
    }
  }

  if (!prev.has(toId)) return null;

  /* Walk the predecessor chain back from the destination. */
  const legs: Leg[] = [];
  let cursor = toId;
  while (cursor !== fromId) {
    const leg = prev.get(cursor);
    if (!leg) return null;
    legs.push(leg);
    cursor = leg.to;
  }
  legs.reverse();

  const points: LatLng[] = [];
  const roads: string[] = [];
  for (const leg of legs) {
    for (let i = 0; i < leg.points.length; i++) {
      /* Skip the shared vertex between consecutive legs. */
      if (points.length > 0 && i === 0) continue;
      points.push(leg.points[i]);
    }
    if (roads[roads.length - 1] !== leg.road) roads.push(leg.road);
  }

  let km = 0;
  for (let i = 1; i < points.length; i++) {
    km += haversineKm(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
  }

  return { from, to, km, points, roads };
}

/* ------------------------------------------------------------------ */
/* Nearest-point projection — snaps a fix onto the road polyline        */
/* ------------------------------------------------------------------ */

export interface Projection {
  /** Position on the polyline, metres from the origin vertex. */
  atM: number;
  lat: number;
  lng: number;
  /** Index of the segment start vertex. */
  segment: number;
}

/** Local flat-earth projection to metres around a reference latitude. */
function toMetres(lat: number, lng: number, refLat: number): [number, number] {
  const mPerDegLat = 110_574;
  const mPerDegLng = 111_320 * Math.cos((refLat * Math.PI) / 180);
  return [(lng * mPerDegLng), (lat * mPerDegLat)];
}

/** Cumulative metres along a polyline. */
export function polylineLengthM(points: LatLng[]): number {
  let m = 0;
  for (let i = 1; i < points.length; i++) {
    m += haversineKm(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]) * 1000;
  }
  return m;
}

/**
 * Closest point on the polyline to (lat, lng), in metres along the line.
 * Used to place a vehicle on its assigned corridor and to snap stops onto it.
 */
export function projectOntoPolyline(points: LatLng[], lat: number, lng: number): Projection | null {
  if (points.length === 0) return null;
  if (points.length === 1) return { atM: 0, lat: points[0][0], lng: points[0][1], segment: 0 };

  const refLat = lat;
  const [px, py] = toMetres(lat, lng, refLat);

  let best: Projection | null = null;
  let bestD2 = Number.POSITIVE_INFINITY;
  let acc = 0;

  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = toMetres(points[i - 1][0], points[i - 1][1], refLat);
    const [bx, by] = toMetres(points[i][0], points[i][1], refLat);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const segM = Math.sqrt(len2);
    let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    const d2 = (px - cx) ** 2 + (py - cy) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = {
        atM: acc + t * segM,
        lat: points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t,
        lng: points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t,
        segment: i - 1,
      };
    }
    acc += segM;
  }

  return best;
}

/** Interpolate a point at a given distance (metres) along a polyline. */
export function pointAtMetres(points: LatLng[], atM: number): { lat: number; lng: number } {
  if (points.length === 0) return { lat: 0, lng: 0 };
  if (points.length === 1) return { lat: points[0][0], lng: points[0][1] };

  let remaining = Math.max(0, atM);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const segM = haversineKm(a[0], a[1], b[0], b[1]) * 1000;
    if (remaining <= segM || i === points.length - 1) {
      const f = segM === 0 ? 0 : Math.min(1, remaining / segM);
      return { lat: a[0] + (b[0] - a[0]) * f, lng: a[1] + (b[1] - a[1]) * f };
    }
    remaining -= segM;
  }
  const last = points[points.length - 1];
  return { lat: last[0], lng: last[1] };
}
