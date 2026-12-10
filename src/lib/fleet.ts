import { COMPANIES } from "@/data/vehicles";
import type { CompanyName, CompanySummaryRow, StatusCounts, StatusFilter, Vehicle } from "@/types/fleet";

/** Count vehicles per status. Every selector in the app derives from the same vehicle list. */
export function countStatuses(vehicles: Vehicle[]): StatusCounts {
  const counts: StatusCounts = { total: vehicles.length, online: 0, driving: 0, parked: 0, offline: 0, alarm: 0 };
  for (const v of vehicles) counts[v.status] += 1;
  return counts;
}

export function companySummary(vehicles: Vehicle[]): CompanySummaryRow[] {
  return COMPANIES.map((company) => {
    const list = vehicles.filter((v) => v.company === company);
    const c = countStatuses(list);
    return { company, total: c.total, online: c.online, driving: c.driving, parked: c.parked, offline: c.offline };
  });
}

export interface VehicleFilter {
  query?: string;
  status?: StatusFilter;
  company?: CompanyName | null;
}

export function filterVehicles(vehicles: Vehicle[], { query = "", status = "all", company = null }: VehicleFilter = {}) {
  const q = query.trim().toUpperCase().replace(/\s+/g, "");
  return vehicles
    .filter((v) => status === "all" || v.status === status)
    .filter((v) => !company || v.company === company)
    .filter((v) => !q || v.plate.includes(q) || v.deviceNo.includes(q))
    .sort((a, b) => a.plate.localeCompare(b.plate));
}

export function groupByCompany(vehicles: Vehicle[]) {
  return COMPANIES.map((company) => ({
    company,
    vehicles: vehicles.filter((v) => v.company === company),
  }));
}
