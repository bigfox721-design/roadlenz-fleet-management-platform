import {
  Activity, Bell, Building2, Cloud, Cpu, Database, FileCog, Fingerprint,
  HardDrive, KeyRound, Link2, Map, MapPinned, Package, RadioTower, ServerCog,
  ShieldCheck, SlidersHorizontal, Smartphone, Truck, UserRound, UsersRound, Waypoints, type LucideIcon,
} from "lucide-react";

export type MoreRouteItem = {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  existing?: boolean;
};

export const MORE_MENU_GROUPS: { title: string; items: MoreRouteItem[] }[] = [
  {
    title: "Fleet Administration",
    items: [
      { id: "companies", label: "Companies", path: "/companies", icon: Building2 },
      { id: "motorcades", label: "Motorcades", path: "/motorcades", icon: Waypoints },
      { id: "vehicles", label: "Vehicles", path: "/vehicles", icon: Truck, existing: true },
      { id: "devices", label: "Devices", path: "/devices", icon: Cpu },
      { id: "device-communication", label: "Device Communication", path: "/device-communication", icon: RadioTower },
      { id: "sim-inventory", label: "SIM Inventory", path: "/sim-inventory", icon: Smartphone },
      { id: "drivers", label: "Drivers", path: "/drivers", icon: UserRound },
      { id: "unassigned-devices", label: "Unassigned Devices", path: "/unassigned-devices", icon: Package },
      { id: "assignments", label: "Assignments", path: "/assignments", icon: Link2 },
      { id: "alerts", label: "Alerts & Events", path: "/alerts", icon: Bell, existing: true },
      { id: "vehicle-management", label: "Vehicle Management", path: "/vehicle-management", icon: Truck },
    ],
  },
  {
    title: "Administration",
    items: [
      { id: "users", label: "Users", path: "/users", icon: UsersRound },
      { id: "roles-permissions", label: "Roles & Permissions", path: "/roles-permissions", icon: ShieldCheck },
      { id: "audit-history", label: "Audit History", path: "/audit-history", icon: Fingerprint },
      { id: "console-experience", label: "Console Experience", path: "/console-experience", icon: SlidersHorizontal },
    ],
  },
  {
    title: "Platform & Workspaces",
    items: [
      { id: "server-control", label: "Server Control", path: "/server", icon: ServerCog, existing: true },
      { id: "client-workspaces", label: "Client Workspaces", path: "/client-workspaces", icon: Cloud },
      { id: "signed-licenses", label: "Signed Licenses", path: "/signed-licenses", icon: KeyRound },
      { id: "branding-domains", label: "Branding & Domains", path: "/branding-domains", icon: Building2 },
      { id: "passenger-tracking", label: "Passenger Tracking", path: "/passenger-tracking", icon: MapPinned },
      { id: "map-providers", label: "Map Providers", path: "/map-providers", icon: Map },
      { id: "ai-safety-policies", label: "AI & Safety Policies", path: "/ai-safety-policies", icon: Activity },
      { id: "report-configuration", label: "Report Configuration", path: "/report-configuration", icon: FileCog },
      { id: "security-users", label: "Security & Users", path: "/security-users", icon: ShieldCheck },
      { id: "configuration", label: "Configuration", path: "/configuration", icon: FileCog },
      { id: "runtime-topology", label: "Runtime Topology", path: "/runtime-topology", icon: Waypoints },
      { id: "storage-deployment", label: "Storage & Deployment", path: "/storage-deployment", icon: Database },
      { id: "media-capacity", label: "Media Capacity", path: "/media-capacity", icon: HardDrive },
      { id: "backup-center", label: "Backup Center", path: "/backup-center", icon: Database },
      { id: "data-recovery", label: "Data Recovery", path: "/data-recovery", icon: HardDrive },
    ],
  },
];

export const MORE_PAGE_ITEMS = MORE_MENU_GROUPS.flatMap((group) => group.items).filter((item) => !item.existing);

