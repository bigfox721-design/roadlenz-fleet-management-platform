/* Shared domain types. Keep these stable so API / WebSocket / device adapters can map into them. */

export type VehicleStatus = "online" | "driving" | "parked" | "offline" | "alarm";
export type StatusFilter = VehicleStatus | "all";

export type CompanyName = "PRM" | "PRM Travels" | "RoadLenz HQ" | "BigFox" | "Unassigned";
export type GsmSignal = "Strong" | "Good" | "Weak" | "None";
export type AlarmPriority = "High" | "Medium" | "Info";
export type TrendRange = "1H" | "6H" | "12H" | "24H";
export type ReportId = "mileage" | "trip" | "alarm" | "utilisation";

export interface Vehicle {
  /** Registration number – also used as the vehicle id. */
  plate: string;
  deviceNo: string;
  company: CompanyName;
  type: string;
  driver: string;
  status: VehicleStatus;
  lat: number;
  lng: number;
  location: string;
  speed: number;
  /** Degrees clockwise from north. */
  heading: number;
  ignition: boolean;
  satellites: number;
  gsm: GsmSignal;
  /** km */
  odometer: number;
  /** percent */
  fuel: number;
  cameras: string[];
  gpsTime: string;
  lastSeen: string;
}

export interface StatusCounts {
  total: number;
  online: number;
  driving: number;
  parked: number;
  offline: number;
  alarm: number;
}

export interface CompanySummaryRow {
  company: CompanyName;
  total: number;
  online: number;
  driving: number;
  parked: number;
  offline: number;
}

export interface AlarmEvent {
  id: string;
  plate: string;
  type: string;
  time: string;
  location: string;
  priority: AlarmPriority;
}

export interface TrendPoint {
  time: string;
  online: number;
  offline: number;
}

export interface MovementMetric {
  id: string;
  label: string;
  value: number;
  unit: string;
  change: number;
  decimals: number;
  series: number[];
}

export interface ReportDefinition {
  id: ReportId;
  title: string;
  description: string;
}
