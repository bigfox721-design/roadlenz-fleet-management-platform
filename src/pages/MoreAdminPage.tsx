import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, Check, Plus, RefreshCw, Search, Settings2, ShieldCheck, X } from "lucide-react";
import { COMPANIES } from "@/data/vehicles";
import { MORE_MENU_GROUPS, type MoreRouteItem } from "@/data/moreNavigation";
import { REPORT_CATALOG, REPORT_CATEGORIES } from "@/data/reportCatalog";
import { useFleet } from "@/context/FleetContext";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/utils/cn";
import { fmtDateTime, fmtTime } from "@/lib/format";

type DataRow = { id: string; values: Record<string, string> };
type Spec = { description: string; notice: string; columns: string[]; rows: DataRow[]; metrics: [string, string, string][] };

const STATIC_ROWS: Record<string, { columns: string[]; rows: Record<string, string>[] }> = {
  motorcades: { columns: ["Motorcade", "Lead vehicle", "Vehicles", "Coordinator", "Status"], rows: [
    { Motorcade: "Chennai Central Demo Convoy", "Lead vehicle": "—", Vehicles: "4 sample vehicles", Coordinator: "Demo fleet desk", Status: "Planned · demo" },
    { Motorcade: "South Corridor Demo Run", "Lead vehicle": "—", Vehicles: "3 sample vehicles", Coordinator: "Demo fleet desk", Status: "Ready · demo" },
    { Motorcade: "Airport Transfer Scenario", "Lead vehicle": "—", Vehicles: "2 sample vehicles", Coordinator: "Demo fleet desk", Status: "Draft · demo" },
  ] },
  "unassigned-devices": { columns: ["Device ID", "Device type", "Received", "Assignment state", "Notes"], rows: [
    { "Device ID": "RL-DEMO-UN-201", "Device type": "GPS tracker · sample", Received: "Demo batch A", "Assignment state": "Awaiting assignment", Notes: "Scenario inventory only" },
    { "Device ID": "RL-DEMO-UN-202", "Device type": "MDVR · sample", Received: "Demo batch A", "Assignment state": "Awaiting assignment", Notes: "Scenario inventory only" },
    { "Device ID": "RL-DEMO-UN-203", "Device type": "GPS tracker · sample", Received: "Demo batch B", "Assignment state": "Awaiting assignment", Notes: "Scenario inventory only" },
    { "Device ID": "RL-DEMO-UN-204", "Device type": "Camera controller · sample", Received: "Demo batch B", "Assignment state": "Awaiting assignment", Notes: "Scenario inventory only" },
  ] },
  users: { columns: ["Name", "Email", "Role", "Last activity", "Status"], rows: [
    { Name: "Arun Kumar", Email: "arun.kumar@example.test", Role: "Fleet Manager", "Last activity": "Demo session", Status: "Active · demo" },
    { Name: "Meena Raj", Email: "meena.raj@example.test", Role: "Operations Analyst", "Last activity": "Sample record", Status: "Active · demo" },
    { Name: "Karthik S", Email: "karthik.s@example.test", Role: "Dispatcher", "Last activity": "Sample record", Status: "Invited · demo" },
    { Name: "Priya N", Email: "priya.n@example.test", Role: "Read only", "Last activity": "Sample record", Status: "Active · demo" },
  ] },
  "roles-permissions": { columns: ["Role", "Members", "Scope", "Permission set", "Status"], rows: [
    { Role: "Fleet Manager", Members: "2 demo users", Scope: "All demo fleets", "Permission set": "Fleet · Operations · Reports", Status: "Enabled · local" },
    { Role: "Operations Analyst", Members: "3 demo users", Scope: "Assigned companies", "Permission set": "Operations · Reports", Status: "Enabled · local" },
    { Role: "Dispatcher", Members: "4 demo users", Scope: "Dispatch groups", "Permission set": "Live fleet · Alerts", Status: "Enabled · local" },
    { Role: "Read only", Members: "5 demo users", Scope: "Assigned companies", "Permission set": "View only", Status: "Enabled · local" },
  ] },
  "audit-history": { columns: ["Time", "Actor", "Activity", "Area", "Result"], rows: Array.from({ length: 8 }, (_, i) => ({
    Time: new Date(Date.now() - i * 47 * 60_000).toISOString(), Actor: ["Demo fleet manager", "Demo analyst", "System preview"][i % 3], Activity: ["Viewed a vehicle record", "Changed a local preference", "Opened an alert detail", "Exported a demo report"][i % 4], Area: ["Fleet", "Console", "Alerts", "Reports"][i % 4], Result: "Sample audit record",
  })) },
  "client-workspaces": { columns: ["Workspace", "Region", "Companies", "Members", "State"], rows: [
    { Workspace: "Chennai Logistics Demo", Region: "Tamil Nadu", Companies: "2 sample", Members: "8 demo users", State: "Active · demo" },
    { Workspace: "South Region Preview", Region: "South India", Companies: "1 sample", Members: "4 demo users", State: "Setup · demo" },
    { Workspace: "Training Workspace", Region: "Local preview", Companies: "1 sample", Members: "3 demo users", State: "Active · demo" },
  ] },
  "signed-licenses": { columns: ["License", "Workspace", "Seats", "Validity", "Verification"], rows: [
    { License: "RL-DEMO-ENT-001", Workspace: "Chennai Logistics Demo", Seats: "25 sample seats", Validity: "Demo term · 2027", Verification: "Not cryptographically verified" },
    { License: "RL-DEMO-STD-002", Workspace: "South Region Preview", Seats: "10 sample seats", Validity: "Demo term · 2027", Verification: "Not cryptographically verified" },
    { License: "RL-DEMO-TRN-003", Workspace: "Training Workspace", Seats: "8 sample seats", Validity: "Demo term · 2027", Verification: "Not cryptographically verified" },
  ] },
  "passenger-tracking": { columns: ["Demo route", "Vehicle", "Route state", "Passenger count", "Data note"], rows: [
    { "Demo route": "Central to Guindy sample", Vehicle: "TN09DC4016", "Route state": "Scenario view", "Passenger count": "Not loaded", "Data note": "No passenger identities or live positions" },
    { "Demo route": "Tambaram corridor sample", Vehicle: "TN07MN5678", "Route state": "Scenario view", "Passenger count": "Not loaded", "Data note": "No passenger identities or live positions" },
    { "Demo route": "OMR campus sample", Vehicle: "TN04GH3456", "Route state": "Scenario view", "Passenger count": "Not loaded", "Data note": "No passenger identities or live positions" },
  ] },
  "map-providers": { columns: ["Provider", "Use", "Availability", "Configuration"], rows: [
    { Provider: "ROADLENZ demo map", Use: "Current preview map", Availability: "Local map layer", Configuration: "Available in this build" },
    { Provider: "OpenStreetMap tiles", Use: "External basemap", Availability: "Not configured", Configuration: "No provider key required for current demo" },
    { Provider: "Commercial map service", Use: "Routing / geocoding", Availability: "Not connected", Configuration: "Credentials not configured" },
  ] },
  "runtime-topology": { columns: ["Component", "Role", "Runtime", "Connection state"], rows: [
    { Component: "ROADLENZ frontend", Role: "Fleet console", Runtime: "Browser application", "Connection state": "Running locally · demo" },
    { Component: "Fleet context", Role: "Shared vehicle state", Runtime: "Browser memory", "Connection state": "Simulated feed" },
    { Component: "Reports export", Role: "CSV download", Runtime: "Local browser", "Connection state": "Demo only" },
    { Component: "Telemetry API", Role: "Production data source", Runtime: "Not configured", "Connection state": "Not connected" },
    { Component: "Media gateway", Role: "Video delivery", Runtime: "Not configured", "Connection state": "Not connected" },
  ] },
  "storage-deployment": { columns: ["Resource", "Environment", "State", "Notes"], rows: [
    { Resource: "Application bundle", Environment: "Local preview", State: "Built frontend", Notes: "Static demo output" },
    { Resource: "Report files", Environment: "Current browser", State: "Local storage", Notes: "CSV demo exports only" },
    { Resource: "Media storage", Environment: "Not configured", State: "Not connected", Notes: "No footage or object storage" },
    { Resource: "Production deployment", Environment: "Not configured", State: "Not deployed", Notes: "Deployment controls are informational" },
  ] },
  "backup-center": { columns: ["Backup record", "Scope", "Created", "Status", "Data note"], rows: [
    { "Backup record": "BK-DEMO-024", Scope: "Configuration sample", Created: "Sample entry · today", Status: "Scenario record", "Data note": "No backup was performed" },
    { "Backup record": "BK-DEMO-023", Scope: "Workspace sample", Created: "Sample entry · yesterday", Status: "Scenario record", "Data note": "No backup was performed" },
    { "Backup record": "BK-DEMO-022", Scope: "Report preferences", Created: "Sample entry · 3 days ago", Status: "Scenario record", "Data note": "No backup was performed" },
  ] },
  "data-recovery": { columns: ["Recovery case", "Source snapshot", "Requested by", "State", "Data note"], rows: [
    { "Recovery case": "REC-DEMO-014", "Source snapshot": "Demo workspace sample", "Requested by": "Preview operator", State: "Dry-run only", "Data note": "No data can be restored" },
    { "Recovery case": "REC-DEMO-013", "Source snapshot": "Demo report settings", "Requested by": "Preview operator", State: "Review sample", "Data note": "No recovery service connected" },
  ] },
};

const PAGE_COPY: Record<string, { description: string; notice: string }> = {
  companies: { description: "Review the company register and fleet ownership in this browser demo.", notice: "Company details are drawn from shared simulated fleet records. Changes are local and are not sent to a service." },
  motorcades: { description: "Review sample convoy plans and their demo vehicle groups.", notice: "Motorcade plans are scenarios only; no route dispatch or live convoy tracking is active." },
  devices: { description: "Browse the device identifiers represented by the shared vehicle inventory.", notice: "Device records are inferred from simulated fleet records; no physical device inventory is connected." },
  "device-communication": { description: "Review simulated reporting and connectivity state for fleet devices.", notice: "Communication state follows the simulated fleet feed, not real device traffic or network health." },
  "sim-inventory": { description: "Inspect sample SIM assignment records and network labels.", notice: "All SIM identifiers and network names are fictional demonstration records." },
  drivers: { description: "Review driver names and their simulated vehicle assignments.", notice: "Driver assignments come from the shared demo fleet and are not an authoritative personnel register." },
  "unassigned-devices": { description: "Assign sample inventory devices to a demo vehicle for this session.", notice: "Assignments in this page are local UI state only and do not provision a device." },
  assignments: { description: "Review vehicle, device and driver associations from the shared fleet dataset.", notice: "Edits are kept in this page session only; no assignment service is connected." },
  "vehicle-management": { description: "Open a fleet-management workspace with company and assignment context.", notice: "The fleet register is shared demo data. Existing Vehicles page remains available for standard search and filters." },
  users: { description: "Review sample application accounts and their illustrative access states.", notice: "The listed accounts are fictional. No identity provider or user administration API is connected." },
  "roles-permissions": { description: "Review demo role definitions and toggle local permission examples.", notice: "Permission changes are local examples and do not alter production access controls." },
  "audit-history": { description: "Search a small set of clearly marked sample audit events.", notice: "Audit entries are synthetic examples, not production audit history." },
  "console-experience": { description: "Tune supported console preferences for this page session.", notice: "Preference switches affect this local interface only and are not saved to a profile service." },
  "client-workspaces": { description: "Review sample client workspace structure and membership counts.", notice: "Workspace names and membership counts are fictitious demonstration data." },
  "signed-licenses": { description: "Review sample license labels and illustrative validity windows.", notice: "No cryptographic signature is verified and no license entitlement is applied." },
  "branding-domains": { description: "Preview local brand and domain settings for the console.", notice: "Changes only update this preview state; no DNS, certificate or tenant branding is changed." },
  "passenger-tracking": { description: "Explore a passenger-tracking interface shell using demo route context.", notice: "No passenger identities, attendance, boarding events or live tracking data are loaded." },
  "map-providers": { description: "Review the map source used by this preview and provider options.", notice: "Provider selection is a local preference preview and does not change map integrations." },
  "ai-safety-policies": { description: "Review example policy controls for AI and safety workflows.", notice: "Policy switches do not run models, change camera detection or create safety events." },
  "report-configuration": { description: "Review report output defaults and jump into the existing Reports & Analytics workflow.", notice: "CSV is the only working export format in the frontend demo. No scheduler or report service is connected." },
  "security-users": { description: "Inspect sample access controls and account overview.", notice: "These controls are illustrative only; no production security or user settings can be changed here." },
  configuration: { description: "Review general application preferences supported in the browser preview.", notice: "Settings are local demo state and do not update a server configuration." },
  "runtime-topology": { description: "See which frontend services are local, simulated or not connected.", notice: "Topology states are explanatory for this build and are not live infrastructure monitoring." },
  "storage-deployment": { description: "Review frontend storage and deployment status labels.", notice: "No deployment, cloud storage or production infrastructure operation is available." },
  "media-capacity": { description: "Review illustrative media storage allocation and capacity categories.", notice: "Capacity numbers are sample planning values; no media storage service is connected." },
  "backup-center": { description: "Review sample backup entries and mark them reviewed locally.", notice: "No backup has been run. Review controls are local UI state and do not create a backup." },
  "data-recovery": { description: "Inspect sample recovery cases and run a non-destructive demo check.", notice: "The recovery check is a UI walkthrough only; no user data is read or restored." },
};

function row(id: string, values: Record<string, string>): DataRow { return { id, values }; }

function moduleSpec(module: MoreRouteItem["id"], vehicles: ReturnType<typeof useFleet>["vehicles"]): Spec {
  const fleet = vehicles.slice(0, 14);
  const uniqueDrivers = [...new Set(vehicles.map((v) => v.driver))];
  let columns: string[] = [];
  let rows: DataRow[] = [];
  switch (module) {
    case "companies":
      columns = ["Company", "Vehicles", "Assigned drivers", "Workspace", "Status"];
      rows = COMPANIES.map((company) => row(company, { Company: company, Vehicles: String(vehicles.filter((v) => v.company === company).length), "Assigned drivers": String(new Set(vehicles.filter((v) => v.company === company).map((v) => v.driver)).size), Workspace: "Chennai demo workspace", Status: "Active · sample" }));
      break;
    case "motorcades": case "unassigned-devices": case "users": case "roles-permissions": case "audit-history": case "client-workspaces": case "signed-licenses": case "passenger-tracking": case "map-providers": case "runtime-topology": case "storage-deployment": case "backup-center": case "data-recovery": {
      const page = STATIC_ROWS[module];
      columns = page.columns;
      rows = page.rows.map((record, i) => row(`${module}-${i}`, record));
      if (module === "motorcades") rows = rows.map((record, i) => {
        const group = vehicles.slice(i * 3, i * 3 + [4, 3, 2][i]);
        return { ...record, values: { ...record.values, "Lead vehicle": group[0]?.plate ?? "—", Vehicles: group.map((v) => v.plate).join(", ") || "No sample vehicles" } };
      });
      break;
    }
    case "devices": case "device-communication": case "sim-inventory": case "drivers": case "assignments": case "vehicle-management": {
      if (module === "drivers") {
        columns = ["Driver", "Company", "Assigned vehicles", "Example vehicle", "Status"];
        rows = uniqueDrivers.map((driver) => { const assigned = vehicles.filter((v) => v.driver === driver); return row(driver, { Driver: driver, Company: assigned[0]?.company ?? "Unassigned", "Assigned vehicles": String(assigned.length), "Example vehicle": assigned[0]?.plate ?? "—", Status: "Demo assignment" }); });
      } else if (module === "sim-inventory") {
        columns = ["SIM record", "Demo network", "Assigned vehicle", "Assignment state", "Record type"];
        rows = fleet.slice(0, 12).map((v, i) => row(`SIM-DEMO-${i + 1}`, { "SIM record": `SIM-DEMO-${String(i + 1).padStart(3, "0")}`, "Demo network": i % 2 ? "Sample cellular A" : "Sample cellular B", "Assigned vehicle": v.plate, "Assignment state": "Assigned · sample", "Record type": "Fictional SIM placeholder" }));
      } else if (module === "assignments") {
        columns = ["Vehicle", "Company", "Driver", "Device ID", "Assignment status"];
        rows = fleet.map((v) => row(v.plate, { Vehicle: v.plate, Company: v.company, Driver: v.driver, "Device ID": v.deviceNo, "Assignment status": "Assigned · demo" }));
      } else if (module === "vehicle-management") {
        columns = ["Registration", "Company", "Type", "Driver", "Device", "Status"];
        rows = vehicles.map((v) => row(v.plate, { Registration: v.plate, Company: v.company, Type: v.type, Driver: v.driver, Device: v.deviceNo, Status: `${v.status} · simulated` }));
      } else {
        columns = ["Device ID", "Device type", "Assigned vehicle", "Company", "Communication state"];
        rows = fleet.map((v) => row(v.deviceNo, { "Device ID": v.deviceNo, "Device type": "Fleet telematics · demo", "Assigned vehicle": v.plate, Company: v.company, "Communication state": `${v.status} · simulated` }));
      }
      break;
    }
    default:
      columns = ["Setting", "Current value", "Scope", "State"];
      rows = [];
  }

  if (module === "unassigned-devices") rows = STATIC_ROWS["unassigned-devices"].rows.map((record, i) => row(`unassigned-${i}`, record));

  if (module === "console-experience") {
    columns = ["Preference", "Current setting", "Effect"];
    rows = [row("density", { Preference: "Interface density", "Current setting": "Comfortable", Effect: "Keeps controls readable" }), row("map-labels", { Preference: "Vehicle labels", "Current setting": "On selection", Effect: "Map overlay preference" }), row("motion", { Preference: "Reduced motion", "Current setting": "System default", Effect: "Animation preference" })];
  }
  if (module === "branding-domains") {
    columns = ["Setting", "Current preview", "Purpose"];
    rows = [row("brand", { Setting: "Brand name", "Current preview": "ROADLENZ", Purpose: "Console label only" }), row("domain", { Setting: "Preview host", "Current preview": "Local Arena preview", Purpose: "Not an owned or verified domain" }), row("accent", { Setting: "Primary accent", "Current preview": "ROADLENZ blue", Purpose: "Local theme preview" })];
  }
  if (module === "ai-safety-policies") {
    columns = ["Policy", "Example rule", "Scope", "State"];
    rows = [row("overspeed", { Policy: "Speed review", "Example rule": "Review overspeed alert records", Scope: "Demo alerts", State: "Enabled · local" }), row("fatigue", { Policy: "Driver fatigue", "Example rule": "Sample event classification", Scope: "Scenario only", State: "Enabled · local" }), row("camera", { Policy: "Camera evidence", "Example rule": "No recording source configured", Scope: "No live source", State: "Inactive · demo" })];
  }
  if (module === "report-configuration") {
    columns = ["Category", "Reports", "Available output", "Integration state"];
    rows = REPORT_CATEGORIES.map((category) => row(category.id, { Category: category.label, Reports: String(REPORT_CATALOG.filter((r) => r.category === category.id).length), "Available output": "CSV demo", "Integration state": "Browser only" }));
  }
  if (module === "security-users") {
    columns = ["Control", "Preview setting", "Scope", "Enforcement"];
    rows = [row("session", { Control: "Session policy", "Preview setting": "Demo session", Scope: "Current browser", Enforcement: "Not server-enforced" }), row("access", { Control: "Role-based access", "Preview setting": "Sample roles", Scope: "Demo accounts", Enforcement: "Not applied" }), row("audit", { Control: "Audit export", "Preview setting": "Sample records", Scope: "Local page", Enforcement: "No audit service" })];
  }
  if (module === "configuration") {
    columns = ["Setting", "Current value", "Area", "State"];
    rows = [row("timezone", { Setting: "Display timezone", "Current value": Intl.DateTimeFormat().resolvedOptions().timeZone, Area: "Console", State: "Browser locale" }), row("locale", { Setting: "Language", "Current value": "English", Area: "Console", State: "Preview default" }), row("csv", { Setting: "Report format", "Current value": "CSV", Area: "Reports", State: "Supported" })];
  }
  if (module === "media-capacity") {
    columns = ["Media class", "Allocated sample", "Retention policy", "Service state"];
    rows = [row("video", { "Media class": "Video clips", "Allocated sample": "420 GB / 1 TB", "Retention policy": "Scenario: 30 days", "Service state": "Not connected" }), row("images", { "Media class": "Snapshots", "Allocated sample": "48 GB / 200 GB", "Retention policy": "Scenario: 14 days", "Service state": "Not connected" }), row("events", { "Media class": "Event metadata", "Allocated sample": "12 GB / 100 GB", "Retention policy": "Scenario: 90 days", "Service state": "Local demo only" })];
  }
  if (module === "users") rows = STATIC_ROWS.users.rows.map((record, i) => row(`user-${i}`, record));
  if (module === "roles-permissions") rows = STATIC_ROWS["roles-permissions"].rows.map((record, i) => row(`role-${i}`, record));
  if (module === "audit-history") rows = STATIC_ROWS["audit-history"].rows.map((record, i) => row(`audit-${i}`, record));

  const copy = PAGE_COPY[module] ?? { description: "Review this module's local demonstration records.", notice: "Demo content only; no backend integration is connected." };
  const metrics: [string, string, string][] = (() => {
    if (module === "companies") return [["Companies", String(rows.length), "Shared demo fleet companies"], ["Vehicles", String(vehicles.length), "Shared simulated fleet"], ["Drivers", String(uniqueDrivers.length), "Names from fleet sample"]];
    if (module === "motorcades") return [["Plans", String(rows.length), "Scenario records"], ["Vehicles in fleet", String(vehicles.length), "Shared sample"], ["Dispatch", "Not connected", "No live dispatch"]];
    if (["devices", "device-communication"].includes(module)) return [["Devices", String(rows.length), "From shared fleet sample"], ["Reporting", String(vehicles.filter((v) => v.status !== "offline").length), "Simulated status only"], ["Live service", "Not connected", "No device network"]];
    if (module === "sim-inventory") return [["SIM samples", String(rows.length), "Fictional identifiers"], ["Assigned", String(rows.length), "Demo vehicle links"], ["Carrier", "Sample only", "No SIM platform"]];
    if (module === "drivers") return [["Driver names", String(rows.length), "Shared fleet records"], ["Assigned vehicles", String(vehicles.length), "Sample assignments"], ["HR service", "Not connected", "Not a staff register"]];
    if (module === "assignments") return [["Assignments", String(rows.length), "Sample fleet associations"], ["Unassigned devices", "4", "Scenario inventory"], ["Changes", "Local only", "Current page session"]];
    if (module === "vehicle-management") return [["Vehicles", String(vehicles.length), "Shared demo fleet"], ["Companies", String(COMPANIES.length), "Shared catalogue"], ["Live updates", "Simulated", "Browser fleet feed"]];
    if (module === "unassigned-devices") return [["Awaiting assignment", String(rows.length), "Demo inventory"], ["Device provisioning", "Not connected", "No real devices"], ["Assignments", "Local only", "Session scoped"]];
    if (module === "users") return [["Sample accounts", String(rows.length), "Fictional accounts"], ["Identity provider", "Not connected", "No login administration"], ["Changes", "Local only", "Browser demo"]];
    if (module === "roles-permissions") return [["Roles", String(rows.length), "Example role catalogue"], ["Permissions", "Editable demo", "Session only"], ["Enforcement", "Not active", "No auth backend"]];
    if (module === "audit-history") return [["Sample events", String(rows.length), "Synthetic records"], ["Search", "Available", "Local table filter"], ["Audit service", "Not connected", "No production history"]];
    if (module === "report-configuration") return [["Report definitions", String(REPORT_CATALOG.length), "Existing catalogue"], ["Categories", String(REPORT_CATEGORIES.length), "Catalogue grouping"], ["CSV output", "Supported", "Local browser download"]];
    return [["Records", String(rows.length), "Demo configuration"], ["Service state", "Local only", "No backend changes"], ["Updated", "This session", "Preview state"]];
  })();
  return { description: copy.description, notice: copy.notice, columns, rows, metrics };
}

export function MoreAdminPage({ moduleId }: { moduleId: string }) {
  const { vehicles } = useFleet();
  const navigate = useNavigate();
  const module = MORE_MENU_GROUPS.flatMap((group) => group.items).find((item) => item.id === moduleId);
  const spec = useMemo(() => moduleSpec(moduleId, vehicles), [moduleId, vehicles]);
  const [records, setRecords] = useState<DataRow[]>(spec.rows);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<DataRow | null>(null);
  const [message, setMessage] = useState("");
  const [refreshedAt, setRefreshedAt] = useState(() => new Date());
  const [newName, setNewName] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState(vehicles[0] ? `${vehicles[0].plate} · ${vehicles[0].company}` : "");
  const [localToggle, setLocalToggle] = useState<Record<string, boolean>>({});

  if (!module) return <div className="m-6 rounded border border-navy-200 bg-white p-6 text-sm text-navy-700">This module route is not registered.</div>;
  const pageRows = records;
  const visible = pageRows.filter((record) => {
    const text = `${record.id} ${Object.values(record.values).join(" ")}`.toLowerCase();
    return (!search || text.includes(search.toLowerCase())) && (statusFilter === "all" || Object.values(record.values).some((value) => value.toLowerCase().includes(statusFilter.toLowerCase())));
  });

  const addSample = () => {
    const name = newName.trim();
    if (!name) { setMessage("Enter a name before adding a demo record."); return; }
    setRecords((prev) => [...prev, row(`${module.id}-${Date.now()}`, { [spec.columns[0]]: name, [spec.columns[1] ?? "Details"]: "Created in this browser session", [spec.columns[spec.columns.length - 1]]: "Local demo" })]);
    setNewName(""); setMessage(`${name} added to this page session only.`);
  };

  const performPrimaryAction = () => {
    if (moduleId === "unassigned-devices") {
      setRecords((prev) => prev.map((record) => record.id === selected?.id ? { ...record, values: { ...record.values, "Assignment state": `Assigned to ${selectedVehicle}`, Notes: "Local session assignment · not provisioned" } } : record));
      setMessage(selected ? `${selected.values["Device ID"]} assigned to ${selectedVehicle} in local demo state.` : "Select an unassigned device row first.");
      return;
    }
    if (moduleId === "assignments") {
      if (!selected) { setMessage("Choose an assignment row to inspect its demo details."); return; }
      setRecords((prev) => prev.map((record) => record.id === selected.id ? { ...record, values: { ...record.values, "Assignment status": "Reviewed · local" } } : record));
      setMessage(`Assignment for ${selected.values.Vehicle} marked reviewed locally.`); return;
    }
    if (moduleId === "backup-center") { setMessage("Demo backup record reviewed. No backup operation was performed."); return; }
    if (moduleId === "data-recovery") { setMessage("Dry-run check complete: no data was read, changed or restored."); return; }
    if (moduleId === "report-configuration") { navigate("/reports"); return; }
    if (moduleId === "runtime-topology") { navigate("/server"); return; }
    if (["companies", "drivers", "motorcades", "users"].includes(moduleId)) { addSample(); return; }
    setRefreshedAt(new Date()); setMessage("Local demo view refreshed; connected services were not contacted.");
  };

  const primaryLabel = moduleId === "unassigned-devices" ? "Assign selected device" : moduleId === "assignments" ? "Mark assignment reviewed" : moduleId === "backup-center" ? "Review sample record" : moduleId === "data-recovery" ? "Run dry-run check" : moduleId === "report-configuration" ? "Open Reports" : moduleId === "runtime-topology" ? "Open Server Control" : ["companies", "drivers", "motorcades", "users"].includes(moduleId) ? "Add demo record" : "Refresh local view";
  const allowsAdd = ["companies", "drivers", "motorcades", "users"].includes(moduleId);

  return <div className="h-full min-h-0 overflow-y-auto bg-page"><div className="mx-auto max-w-[1500px] space-y-4 p-4 lg:p-6">
    <PageHeader breadcrumb={`More / ${MORE_MENU_GROUPS.find((group) => group.items.some((item) => item.id === moduleId))?.title ?? "Workspace"}`} title={module.label} subtitle={spec.description} actions={<div className="flex flex-wrap items-center gap-2"><span className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">Frontend demo</span><Button variant="outline" size="sm" onClick={() => { setRefreshedAt(new Date()); setMessage("Displayed sample records refreshed locally."); }}><RefreshCw className="size-4"/>Refresh</Button></div>} />
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2"><p className="text-sm leading-5 text-amber-950">{spec.notice}</p><span className="shrink-0 text-xs text-amber-800">Updated {fmtTime(refreshedAt.toISOString())}</span></div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{spec.metrics.map(([label, value, note]) => <Card key={label} className="p-3"><p className="text-xs font-medium text-navy-500">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums text-navy-950">{value}</p><p className="mt-1 text-xs text-navy-500">{note}</p></Card>)}</div>

    {(moduleId === "console-experience" || moduleId === "roles-permissions" || moduleId === "ai-safety-policies" || moduleId === "security-users" || moduleId === "configuration" || moduleId === "map-providers" || moduleId === "branding-domains" || moduleId === "storage-deployment" || moduleId === "media-capacity") && <SettingsPanel moduleId={moduleId} rows={spec.rows} onToggle={(key) => setLocalToggle((prev) => ({ ...prev, [key]: !(prev[key] ?? true) }))} toggles={localToggle} />}

    {moduleId === "unassigned-devices" && <div className="flex flex-wrap items-center gap-2 rounded border border-navy-200 bg-white p-3"><label className="text-sm font-medium text-navy-700">Assign to demo vehicle<Select aria-label="Select vehicle for local device assignment" value={selectedVehicle} onChange={(event) => setSelectedVehicle(event.target.value)} className="ml-2 inline-flex h-9 w-64"><option value="">Choose a vehicle</option>{vehicles.map((vehicle) => <option key={vehicle.plate} value={`${vehicle.plate} · ${vehicle.company}`}>{vehicle.plate} · {vehicle.company}</option>)}</Select></label><span className="text-xs text-navy-500">Local display only. No provisioning request is sent.</span></div>}

    <Card className="overflow-hidden"><CardHeader className="flex flex-wrap items-center gap-3 border-b border-navy-200 p-3"><div className="mr-auto"><CardTitle>{moduleId === "audit-history" ? "Sample activity history" : moduleId === "report-configuration" ? "Report catalogue settings" : `${module.label} register`}</CardTitle><p className="mt-1 text-xs text-navy-500">{visible.length} of {pageRows.length} records · demo data</p></div><label className="relative w-full sm:w-64"><Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-navy-400"/><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search this module" aria-label={`Search ${module.label}`} className="h-9 pl-8"/></label><Select aria-label="Filter module records" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-9 w-full sm:w-44"><option value="all">All records</option><option value="active">Active / enabled</option><option value="not connected">Not connected</option><option value="sample">Sample / demo</option></Select></CardHeader>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-navy-50 text-xs font-semibold uppercase tracking-wide text-navy-600"><tr>{spec.columns.map((column) => <th key={column} className="px-3 py-2.5">{column}</th>)}<th className="px-3 py-2.5 text-right">Details</th></tr></thead><tbody className="divide-y divide-navy-100">{visible.map((record) => <tr key={record.id} className="hover:bg-navy-50">{spec.columns.map((column) => <td key={column} className="px-3 py-2.5 text-navy-800">{moduleId === "audit-history" && column === "Time" ? fmtDateTime(record.values[column]) : record.values[column] ?? "—"}</td>)}<td className="px-3 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => setSelected(record)}>View details</Button></td></tr>)}{visible.length===0&&<tr><td colSpan={spec.columns.length+1} className="px-3 py-12 text-center text-sm text-navy-500">No matching {module.label.toLowerCase()} records. Adjust your search or filters.</td></tr>}</tbody></table></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-200 p-3"><div className="flex flex-wrap items-center gap-2">{allowsAdd&&<Input value={newName} onChange={(event) => setNewName(event.target.value)} aria-label={`New ${module.label.toLowerCase()} demo record name`} placeholder={`New ${module.label.toLowerCase()} name`} className="h-9 w-56"/>}<Button size="sm" variant={allowsAdd?"default":"outline"} onClick={performPrimaryAction}>{allowsAdd&&<Plus className="size-4"/>}{primaryLabel}</Button>{moduleId === "report-configuration" && <Button variant="outline" size="sm" onClick={() => navigate("/reports")}>Open Reports & Analytics<ArrowUpRight className="size-4"/></Button>}</div><p className="text-xs text-navy-500">Local page state · no server changes · refreshed {fmtTime(refreshedAt.toISOString())}</p></div>
    </Card>
    {message&&<div role="status" className="flex items-center justify-between gap-3 rounded border border-electric-200 bg-electric-50 px-3 py-2 text-sm text-electric-900">{message}<button type="button" onClick={() => setMessage("")} aria-label="Dismiss message"><X className="size-4"/></button></div>}
    <div className="flex items-center justify-between border-t border-navy-200 pt-3 text-xs text-navy-500"><Link to="/operations" className="font-medium text-electric-700 hover:text-electric-900">← Back to Operations</Link><span>ROADLENZ browser demo · No connected service</span></div>
  </div>
  {selected&&<div className="fixed inset-0 z-[1300] bg-navy-950/30" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><aside role="dialog" aria-modal="true" aria-label={`${module.label} record details`} className="ml-auto flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-navy-200 bg-white shadow-xl"><div className="flex items-start gap-3 border-b border-navy-200 p-4"><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-electric-700">{module.label} · demo details</p><h2 className="mt-1 text-lg font-semibold text-navy-950">{spec.columns.map((column) => selected.values[column]).find(Boolean) ?? "Record details"}</h2></div><button type="button" aria-label="Close details" onClick={() => setSelected(null)} className="rounded p-1.5 text-navy-500 hover:bg-navy-100"><X className="size-5"/></button></div><dl className="divide-y divide-navy-100 px-4">{Object.entries(selected.values).map(([key, value]) => <div key={key} className="grid grid-cols-2 gap-3 py-3 text-sm"><dt className="text-navy-500">{key}</dt><dd className="text-right font-medium text-navy-900">{value}</dd></div>)}</dl><div className="mt-auto border-t border-navy-200 p-4"><p className="text-xs text-navy-500">Values are illustrative only and not connected to production systems.</p></div></aside></div>}
  </div>;
}

function SettingsPanel({ moduleId, rows, toggles, onToggle }: { moduleId: string; rows: DataRow[]; toggles: Record<string, boolean>; onToggle: (key: string) => void }) {
  const [mapProvider, setMapProvider] = useState("ROADLENZ demo map");
  const [brand, setBrand] = useState("ROADLENZ");
  const [domain, setDomain] = useState("preview.local");
  const isRole = moduleId === "roles-permissions";
  const isMap = moduleId === "map-providers";
  const isBrand = moduleId === "branding-domains";
  const isAI = moduleId === "ai-safety-policies";
  const heading = isRole ? "Role permission examples" : isMap ? "Provider preference" : isBrand ? "Brand preview" : isAI ? "Policy controls" : "Local preferences";
  return <Card className="p-4"><div className="mb-3 flex items-center gap-2"><Settings2 className="size-4 text-electric-700"/><h2 className="text-sm font-semibold text-navy-900">{heading}</h2></div>
    {isRole ? <div className="grid gap-3 md:grid-cols-2">{["View fleet", "Acknowledge demo alert", "Download demo CSV", "Edit local preferences", "Manage sample users", "View sample audit entries"].map((permission) => <label key={permission} className="flex min-h-10 items-center gap-3 rounded border border-navy-200 px-3 py-2 text-sm text-navy-800"><input type="checkbox" defaultChecked={permission!=="Manage sample users"} className="size-4 accent-electric-600"/>{permission}<span className="ml-auto text-xs text-navy-400">local example</span></label>)}</div>
      : isMap ? <label className="block max-w-lg space-y-1.5 text-sm font-medium text-navy-700">Selected preview provider<Select value={mapProvider} onChange={(event) => setMapProvider(event.target.value)} className="h-10"><option>ROADLENZ demo map</option><option>OpenStreetMap tiles · not configured</option><option>Commercial provider · not configured</option></Select><span className="text-xs font-normal text-navy-500">Selected locally only; existing map rendering is unchanged.</span></label>
      : isBrand ? <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5 text-sm font-medium">Brand label<Input value={brand} onChange={(event) => setBrand(event.target.value)} className="h-10"/></label><label className="space-y-1.5 text-sm font-medium">Preview domain<Input value={domain} onChange={(event) => setDomain(event.target.value)} className="h-10"/></label><div className="col-span-full flex items-center gap-3 rounded bg-navy-50 p-3"><span className="size-8 rounded bg-electric-600"/><span className="text-sm font-semibold text-navy-900">{brand || "Brand preview"}</span><span className="ml-auto text-xs text-navy-500">{domain}</span></div></div>
      : moduleId === "storage-deployment" || moduleId === "media-capacity" ? <div className="space-y-3">{rows.map((record) => <div key={record.id} className="grid grid-cols-1 items-center gap-2 rounded border border-navy-100 p-3 sm:grid-cols-[180px_1fr_auto]"><span className="text-sm font-medium text-navy-800">{record.values[Object.keys(record.values)[0]]}</span><div className="h-2 overflow-hidden rounded bg-navy-100"><span className="block h-full w-2/5 rounded bg-electric-500"/></div><span className="text-xs text-navy-500">Illustrative capacity only</span></div>)}</div>
      : <div className="grid gap-2 md:grid-cols-2">{rows.map((record) => { const key = record.id; const label = record.values[Object.keys(record.values)[0]]; const checked = toggles[key] ?? record.values.State?.startsWith("Enabled") ?? true; return <button key={key} type="button" role="switch" aria-checked={checked} onClick={() => onToggle(key)} className="flex min-h-12 items-center gap-3 rounded border border-navy-200 px-3 py-2 text-left hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-500"><span className={cn("flex size-7 items-center justify-center rounded",checked?"bg-emerald-50 text-emerald-700":"bg-navy-100 text-navy-500")}><Check className="size-4"/></span><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-navy-900">{label}</span><span className="block text-xs text-navy-500">{record.values[Object.keys(record.values)[1]]}</span></span><span className="text-xs text-navy-500">{checked?"Enabled · local":"Disabled · local"}</span></button>; })}</div>}
    <p className="mt-3 text-xs text-navy-500">{moduleId === "security-users" ? <><ShieldCheck className="mr-1 inline size-4"/>No production security settings are changed.</> : "Controls modify this preview session only."}</p>
  </Card>;
}
