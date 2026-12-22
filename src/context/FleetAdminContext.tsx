import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { COMPANIES, INITIAL_VEHICLES } from "@/data/vehicles";

export type RecordStatus = "Active" | "Inactive" | "Pending" | "Unassigned";
export type CompanyRecord = { id: string; name: string; code: string; contactName: string; email: string; phone: string; address?: string; status: RecordStatus; registeredAt: string };
export type MotorcadeRecord = { id: string; name: string; code?: string; description: string; companyId: string; vehicleIds: string[]; status: "Planned" | "Active" | "Completed" | "Draft"; createdAt: string };
export type DeviceRecord = { id: string; type: string; imei: string; serial: string; model: string; assignedVehicleId: string | null; status: "Connected · simulated" | "Disconnected · simulated" | "Inactive" | "Ready to assign"; lastReportedAt: string | null; demoOnly?: boolean };
export type DriverRecord = { id: string; name: string; phone: string; license: string; companyId: string; status: RecordStatus };
export type SimRecord = { id: string; number: string; provider: string; iccid?: string; deviceId: string | null; status: RecordStatus };
export type AssignmentHistoryEntry = { at: string; action: string; fromVehicle?: string; toVehicle?: string; note: string };
export type AssignmentRecord = { id: string; vehicleId: string; deviceId: string; driverId: string | null; companyId: string; status: "Active" | "Ended"; assignedAt: string; endedAt: string | null; history: AssignmentHistoryEntry[] };
export type VehicleAdminMeta = { vehicleId: string; vin: string; registrationDate: string; ownership: "Owned" | "Leased"; documentation: "Verified · demo" | "Review · demo"; lifecycle: "In service" | "Standby" | "Retired" };
export type FleetAdminData = { companies: CompanyRecord[]; motorcades: MotorcadeRecord[]; devices: DeviceRecord[]; drivers: DriverRecord[]; sims: SimRecord[]; assignments: AssignmentRecord[]; vehicleMeta: Record<string, VehicleAdminMeta> };

const STORAGE_KEY = "roadlenz-fleet-admin-v3";
const nowIso = () => new Date().toISOString();
const makeSeed = (): FleetAdminData => {
  const companies: CompanyRecord[] = COMPANIES.map((name, index) => ({
    id: name, name, code: ["PRM", "PRMT", "RLHQ", "BFOX", "UNAS"][index], contactName: ["R. Prakash", "S. Kumar", "Operations Desk", "A. Dev", "Unassigned"][index],
    email: `fleet-${["prm", "travel", "hq", "bigfox", "unassigned"][index]}@example.test`, phone: `+91 90000 10${String(index + 1).padStart(3, "0")}`,
    status: name === "Unassigned" ? "Unassigned" : "Active", registeredAt: new Date(Date.now() - (index + 1) * 86_400_000 * 180).toISOString(),
  }));
  companies.push(...["Kaveri Logistics", "South Coast Carriers", "Metroline Transport"].map((name, i) => ({ id: name, name, code: ["KVL", "SCC", "MTR"][i], contactName: ["N. Gopal", "V. Meena", "P. Dinesh"][i], email: `fleet${i+6}@example.test`, phone: `+91 98400 12${String(i+1).padStart(3,"0")}`, address: ["Guindy, Chennai", "Ambattur, Chennai", "Poonamallee, Chennai"][i], status: "Active" as RecordStatus, registeredAt: new Date(Date.now() - 120*86400000).toISOString() })));
  const driverByName = new Map<string, DriverRecord>();
  for (const v of INITIAL_VEHICLES) if (!driverByName.has(v.driver)) {
    const i = driverByName.size + 1;
    driverByName.set(v.driver, { id: `DRV-${String(i).padStart(3, "0")}`, name: v.driver, phone: `+91 90001 2${String(i).padStart(4, "0")}`, license: `TN-DEMO-${String(100000 + i)}`, companyId: v.company, status: "Active" });
  }
  const drivers = [...driverByName.values()];
  while (drivers.length < 80) { const i = drivers.length + 1; drivers.push({ id: `DRV-${String(i).padStart(3,"0")}`, name: ["A. Kumar", "M. Raj", "S. Prakash", "V. Senthil", "R. Baskar"][i%5] + ` ${i}`, phone: `+91 98${String(40000000+i).slice(0,8)}`, license: `TN-DEMO-${String(120000+i)}`, companyId: companies[i % (companies.length-1)].id, status: "Active" }); }
  const devices: DeviceRecord[] = INITIAL_VEHICLES.map((v, i) => ({ id: v.deviceNo, type: v.cameras.length ? "GPS + MDVR" : "GPS tracker", imei: `3567${String(100000000000 + i).slice(-12)}`, serial: `RL-SN-${String(i + 1).padStart(5, "0")}`, model: v.cameras.length ? "RoadLenz Vision D4 · demo" : "RoadLenz Track T1 · demo", assignedVehicleId: i < 111 ? v.plate : null, status: v.status === "offline" ? "Disconnected · simulated" : "Connected · simulated", lastReportedAt: v.lastSeen }));
  // A few sample stock units start unassigned so the assignment workflow can be exercised.
  for (let i = 1; i <= 0; i++) devices.push({ id: `RL-DEMO-UN-${200 + i}`, type: i === 2 ? "MDVR · demo" : "GPS tracker · demo", imei: `3599${String(100000000000 + i).slice(-12)}`, serial: `RL-STOCK-${String(i).padStart(3, "0")}`, model: i === 2 ? "RoadLenz Vision D4 · demo" : "RoadLenz Track T1 · demo", assignedVehicleId: null, status: "Ready to assign", lastReportedAt: null, demoOnly: true });
  const sims: SimRecord[] = INITIAL_VEHICLES.map((v, i) => ({ id: `SIM-${String(i + 1).padStart(4, "0")}`, number: `+91 90002 ${String(10000 + i).slice(-5)}`, provider: i % 2 ? "DemoNet South" : "Sample Mobile", deviceId: v.deviceNo, status: "Active" }));
  const usedDrivers = new Set<string>();
  const assignments: AssignmentRecord[] = INITIAL_VEHICLES.map((v, i) => {
    const driver = driverByName.get(v.driver)!;
    const driverId = usedDrivers.has(driver.id) ? null : driver.id;
    if (driverId) usedDrivers.add(driverId);
    return { id: `ASN-${String(i + 1).padStart(5, "0")}`, vehicleId: v.plate, deviceId: v.deviceNo, driverId, companyId: v.company, status: i < 111 ? "Active" : "Ended", assignedAt: v.lastSeen, endedAt: i < 111 ? null : nowIso(), history: [{ at: v.lastSeen, action: i < 111 ? "Initial demo assignment" : "Assignment ended · demo stock", toVehicle: v.plate, note: "Imported from shared simulated fleet" }] };
  });
  const motorcades: MotorcadeRecord[] = [
    { id: "MOT-DEMO-01", name: "Chennai Central Demo Convoy", description: "Sample central Chennai multi-vehicle coordination plan.", companyId: "PRM Travels", vehicleIds: INITIAL_VEHICLES.slice(0, 4).map((v) => v.plate), status: "Planned", createdAt: nowIso() },
    { id: "MOT-DEMO-02", name: "South Corridor Demo Run", description: "Scenario run for South Chennai depot movements.", companyId: "PRM", vehicleIds: INITIAL_VEHICLES.slice(4, 7).map((v) => v.plate), status: "Active", createdAt: nowIso() },
    { id: "MOT-DEMO-03", name: "Airport Transfer Scenario", description: "Draft motorcade example; no dispatch is connected.", companyId: "RoadLenz HQ", vehicleIds: INITIAL_VEHICLES.slice(7, 9).map((v) => v.plate), status: "Draft", createdAt: nowIso() },
  ];
  for (let i = motorcades.length + 1; i <= 12; i++) motorcades.push({ id: `MOT-DEMO-${String(i).padStart(2,"0")}`, name: [`North Chennai Depot Run`, `OMR Freight Group`, `Airport Cargo Convoy`, `Tambaram Shuttle Plan`, `Guindy Supply Route`, `Coastal Transfer Group`, `West Ring Road Run`, `Central Market Delivery`, `Port Connector Convoy`][(i-4)%9], code: `MOT-${String(i).padStart(3,"0")}`, description: "Fictional operations scenario for the local fleet demo.", companyId: companies[i % (companies.length-1)].id, vehicleIds: INITIAL_VEHICLES.slice(i*2, i*2+3).map(v=>v.plate), status: ["Planned","Active","Draft"][i%3] as MotorcadeRecord["status"], createdAt: new Date(Date.now()-i*86400000).toISOString() });
  const vehicleMeta = Object.fromEntries(INITIAL_VEHICLES.map((v, i) => [v.plate, { vehicleId: v.plate, vin: `RL-DEMO-VIN-${String(i + 1).padStart(6, "0")}`, registrationDate: new Date(Date.now() - (i + 90) * 86_400_000).toISOString(), ownership: (i % 4 === 0 ? "Leased" : "Owned") as "Owned" | "Leased", documentation: (i % 7 === 0 ? "Review · demo" : "Verified · demo") as "Verified · demo" | "Review · demo", lifecycle: (v.status === "offline" ? "Standby" : "In service") as "In service" | "Standby" | "Retired" }]));
  return { companies, motorcades, devices, drivers, sims, assignments, vehicleMeta };
};
function loadData(): FleetAdminData {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as FleetAdminData | null;
    if (parsed && Array.isArray(parsed.companies) && Array.isArray(parsed.devices) && Array.isArray(parsed.assignments)) return parsed;
  } catch { /* corrupt or old demo storage: regenerate safe sample data */ }
  return makeSeed();
}

type NewRecord<T> = Omit<T, "id">;
interface FleetAdminValue extends FleetAdminData {
  addCompany: (record: NewRecord<CompanyRecord>) => void;
  updateCompany: (id: string, patch: Partial<CompanyRecord>) => void;
  addMotorcade: (record: NewRecord<MotorcadeRecord>) => void;
  updateMotorcade: (id: string, patch: Partial<MotorcadeRecord>) => void;
  addDevice: (record: NewRecord<DeviceRecord>) => void;
  updateDevice: (id: string, patch: Partial<DeviceRecord>) => void;
  addDriver: (record: NewRecord<DriverRecord>) => void;
  updateDriver: (id: string, patch: Partial<DriverRecord>) => void;
  addSim: (record: NewRecord<SimRecord>) => void;
  updateSim: (id: string, patch: Partial<SimRecord>) => void;
  assign: (vehicleId: string, deviceId: string, driverId: string | null) => string | null;
  updateAssignment: (id: string, vehicleId: string, deviceId: string, driverId: string | null) => string | null;
  endAssignment: (id: string) => void;
  updateVehicleMeta: (id: string, patch: Partial<VehicleAdminMeta>) => void;
  deleteRecord: (kind: "companies" | "motorcades" | "devices" | "drivers" | "sims", id: string) => void;
}
const FleetAdminContext = createContext<FleetAdminValue | null>(null);
const uniqueId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function FleetAdminProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<FleetAdminData>(loadData);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data]);
  const addCompany = useCallback((record: NewRecord<CompanyRecord>) => setData((d) => ({ ...d, companies: [...d.companies, { ...record, id: uniqueId("CO") }] })), []);
  const updateCompany = useCallback((id: string, patch: Partial<CompanyRecord>) => setData((d) => ({ ...d, companies: d.companies.map((x) => x.id === id ? { ...x, ...patch } : x) })), []);
  const addMotorcade = useCallback((record: NewRecord<MotorcadeRecord>) => setData((d) => ({ ...d, motorcades: [...d.motorcades, { ...record, id: uniqueId("MOT") }] })), []);
  const updateMotorcade = useCallback((id: string, patch: Partial<MotorcadeRecord>) => setData((d) => ({ ...d, motorcades: d.motorcades.map((x) => x.id === id ? { ...x, ...patch } : x) })), []);
  const addDevice = useCallback((record: NewRecord<DeviceRecord>) => setData((d) => ({ ...d, devices: [...d.devices, { ...record, id: uniqueId("DEV") }] })), []);
  const updateDevice = useCallback((id: string, patch: Partial<DeviceRecord>) => setData((d) => ({ ...d, devices: d.devices.map((x) => x.id === id ? { ...x, ...patch } : x) })), []);
  const addDriver = useCallback((record: NewRecord<DriverRecord>) => setData((d) => ({ ...d, drivers: [...d.drivers, { ...record, id: uniqueId("DRV") }] })), []);
  const updateDriver = useCallback((id: string, patch: Partial<DriverRecord>) => setData((d) => ({ ...d, drivers: d.drivers.map((x) => x.id === id ? { ...x, ...patch } : x) })), []);
  const addSim = useCallback((record: NewRecord<SimRecord>) => setData((d) => ({ ...d, sims: [...d.sims, { ...record, id: uniqueId("SIM") }] })), []);
  const updateSim = useCallback((id: string, patch: Partial<SimRecord>) => setData((d) => ({ ...d, sims: d.sims.map((x) => x.id === id ? { ...x, ...patch } : x) })), []);
  const updateVehicleMeta = useCallback((id: string, patch: Partial<VehicleAdminMeta>) => setData((d) => ({ ...d, vehicleMeta: { ...d.vehicleMeta, [id]: { ...d.vehicleMeta[id], ...patch } } })), []);
  const deleteRecord = useCallback((kind: "companies" | "motorcades" | "devices" | "drivers" | "sims", id: string) => setData((d) => ({ ...d, [kind]: (d[kind] as Array<{id:string}>).filter(x => x.id !== id) })), []);

  const validate = useCallback((vehicleId: string, deviceId: string, driverId: string | null, exceptId?: string, dataNow = data) => {
    if (!vehicleId || !deviceId) return "Select a vehicle and a device.";
    if (!dataNow.devices.some((d) => d.id === deviceId)) return "The selected device does not exist.";
    if (dataNow.assignments.some((a) => a.id !== exceptId && a.status === "Active" && a.vehicleId === vehicleId)) return "This vehicle already has an active device assignment. End it before replacing it.";
    if (dataNow.assignments.some((a) => a.id !== exceptId && a.status === "Active" && a.deviceId === deviceId)) return "This device already has an active vehicle assignment.";
    if (driverId && dataNow.assignments.some((a) => a.id !== exceptId && a.status === "Active" && a.driverId === driverId)) return "This driver already has an active vehicle assignment.";
    if (driverId && !dataNow.drivers.some((d) => d.id === driverId && d.status === "Active")) return "Choose an active driver.";
    return null;
  }, [data]);
  const assign = useCallback((vehicleId: string, deviceId: string, driverId: string | null) => {
    const error = validate(vehicleId, deviceId, driverId);
    if (error) return error;
    const at = nowIso(); const vehicle = INITIAL_VEHICLES.find((v) => v.plate === vehicleId);
    const assignment: AssignmentRecord = { id: uniqueId("ASN"), vehicleId, deviceId, driverId, companyId: vehicle?.company ?? "Unassigned", status: "Active", assignedAt: at, endedAt: null, history: [{ at, action: "Assigned", toVehicle: vehicleId, note: "Local demo assignment" }] };
    setData((d) => ({ ...d, assignments: [...d.assignments, assignment], devices: d.devices.map((device) => device.id === deviceId ? { ...device, assignedVehicleId: vehicleId } : device) }));
    return null;
  }, [validate]);
  const updateAssignment = useCallback((id: string, vehicleId: string, deviceId: string, driverId: string | null) => {
    const error = validate(vehicleId, deviceId, driverId, id);
    if (error) return error;
    const current = data.assignments.find((x) => x.id === id);
    if (!current || current.status !== "Active") return "Only an active assignment can be edited.";
    const at = nowIso();
    const vehicle = INITIAL_VEHICLES.find((v) => v.plate === vehicleId);
    setData((d) => ({
      ...d,
      assignments: d.assignments.map((x) => x.id === id ? { ...x, vehicleId, deviceId, driverId, companyId: vehicle?.company ?? "Unassigned", history: [...x.history, { at, action: "Updated", fromVehicle: current.vehicleId, toVehicle: vehicleId, note: "Updated locally in demo" }] } : x),
      devices: d.devices.map((device) => ({ ...device, assignedVehicleId: device.id === deviceId ? vehicleId : device.id === current.deviceId && current.deviceId !== deviceId ? null : device.assignedVehicleId })),
    }));
    return null;
  }, [data, validate]);
  const endAssignment = useCallback((id: string) => setData((d) => ({ ...d, assignments: d.assignments.map((a) => a.id === id && a.status === "Active" ? { ...a, status: "Ended", endedAt: nowIso(), history: [...a.history, { at: nowIso(), action: "Ended", fromVehicle: a.vehicleId, note: "Ended in local demo" }] } : a), devices: d.devices.map((device) => { const a = d.assignments.find((x) => x.id === id); return a && device.id === a.deviceId ? { ...device, assignedVehicleId: null } : device; }) })), []);

  const value = useMemo(() => ({ ...data, addCompany, updateCompany, addMotorcade, updateMotorcade, addDevice, updateDevice, addDriver, updateDriver, addSim, updateSim, assign, updateAssignment, endAssignment, updateVehicleMeta, deleteRecord }), [data, addCompany, updateCompany, addMotorcade, updateMotorcade, addDevice, updateDevice, addDriver, updateDriver, addSim, updateSim, assign, updateAssignment, endAssignment, updateVehicleMeta, deleteRecord]);
  return <FleetAdminContext.Provider value={value}>{children}</FleetAdminContext.Provider>;
}
export function useFleetAdmin() { const ctx = useContext(FleetAdminContext); if (!ctx) throw new Error("useFleetAdmin must be used inside FleetAdminProvider"); return ctx; }
