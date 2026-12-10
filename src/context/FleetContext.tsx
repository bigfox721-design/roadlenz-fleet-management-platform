import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { INITIAL_VEHICLES, SIM_NOW_MS } from "@/data/vehicles";
import { countStatuses } from "@/lib/fleet";
import type { CompanyName, StatusCounts, StatusFilter, Vehicle } from "@/types/fleet";

interface FlyRequest {
  plate: string;
  id: number;
}

interface FleetContextValue {
  vehicles: Vehicle[];
  counts: StatusCounts;
  selectedPlate: string;
  selectedVehicle: Vehicle | null;
  selectVehicle: (plate: string, opts?: { fly?: boolean }) => void;
  flyRequest: FlyRequest | null;
  statusFilter: StatusFilter;
  setStatusFilter: (status: StatusFilter) => void;
  companyFilter: CompanyName | null;
  setCompanyFilter: (company: CompanyName | null) => void;
  /** Timestamp of the most recent feed update. */
  lastUpdated: Date;
}

const FleetContext = createContext<FleetContextValue | null>(null);

/** Telemetry feed interval. A WebSocket adapter would replace this timer. */
const FEED_INTERVAL_MS = 4000;
const DEFAULT_SELECTED = "TN09DC4016";

/** Advances one simulated telemetry tick. Only driving vehicles move. */
function stepVehicle(v: Vehicle, dtSec: number, nowIso: string): Vehicle {
  if (v.status === "offline") return v;
  if (v.status !== "driving") return { ...v, gpsTime: nowIso, lastSeen: nowIso };

  const speed = Math.min(80, Math.max(15, v.speed + (Math.random() - 0.5) * 8));
  let heading = (v.heading + (Math.random() - 0.5) * 16 + 360) % 360;
  const distKm = (speed / 3600) * dtSec;
  const rad = (heading * Math.PI) / 180;
  let lat = v.lat + (distKm * Math.cos(rad)) / 111.32;
  let lng = v.lng + (distKm * Math.sin(rad)) / (111.32 * Math.cos((v.lat * Math.PI) / 180));

  // Keep simulated vehicles inside the Chennai operating area.
  if (lat < 12.86 || lat > 13.16 || lng < 80.08 || lng > 80.3) {
    heading = (heading + 180) % 360;
    lat = v.lat;
    lng = v.lng;
  }

  return {
    ...v,
    lat,
    lng,
    speed: Math.round(speed),
    heading: Math.round(heading),
    odometer: Math.round((v.odometer + distKm) * 10) / 10,
    gpsTime: nowIso,
    lastSeen: nowIso,
  };
}

export function FleetProvider({ children }: { children: ReactNode }) {
  const [vehicles, setVehicles] = useState<Vehicle[]>(INITIAL_VEHICLES);
  const [selectedPlate, setSelectedPlate] = useState<string>(DEFAULT_SELECTED);
  const [flyRequest, setFlyRequest] = useState<FlyRequest | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [companyFilter, setCompanyFilter] = useState<CompanyName | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());
  const loadedAt = useRef<number>(Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      const nowIso = new Date(SIM_NOW_MS + (Date.now() - loadedAt.current)).toISOString();
      setVehicles((prev) => prev.map((v) => stepVehicle(v, FEED_INTERVAL_MS / 1000, nowIso)));
      setLastUpdated(new Date());
    }, FEED_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  const selectVehicle = useCallback((plate: string, opts?: { fly?: boolean }) => {
    setSelectedPlate(plate);
    if (opts?.fly) setFlyRequest({ plate, id: Date.now() + Math.random() });
  }, []);

  const counts = useMemo(() => countStatuses(vehicles), [vehicles]);
  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.plate === selectedPlate) ?? null,
    [vehicles, selectedPlate]
  );

  const value = useMemo<FleetContextValue>(
    () => ({
      vehicles,
      counts,
      selectedPlate,
      selectedVehicle,
      selectVehicle,
      flyRequest,
      statusFilter,
      setStatusFilter,
      companyFilter,
      setCompanyFilter,
      lastUpdated,
    }),
    [vehicles, counts, selectedPlate, selectedVehicle, selectVehicle, flyRequest, statusFilter, companyFilter, lastUpdated]
  );

  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>;
}

export function useFleet(): FleetContextValue {
  const ctx = useContext(FleetContext);
  if (!ctx) throw new Error("useFleet must be used inside <FleetProvider>");
  return ctx;
}
