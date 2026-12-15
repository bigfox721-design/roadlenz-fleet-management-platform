import { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Bell,
  Building2,
  ChevronDown,
  CircleHelp,
  Cloud,
  Database,
  FileCog,
  Fingerprint,
  HardDrive,
  KeyRound,
  Link2,
  Map,
  MapPinned,
  Package,
  RadioTower,
  ServerCog,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  UserRound,
  UsersRound,
  Waypoints,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  PlayCircle,
  Cpu,
  Truck,
  Radio,
  Search,
  Settings,
  User,
  Video,
  Settings2,
} from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { ALARM_EVENTS } from "@/data/fleetData";
import { filterVehicles } from "@/lib/fleet";
import { fmtTime } from "@/lib/format";
import { STATUS_META } from "@/lib/status";
import { cn } from "@/utils/cn";
import { StatusDot } from "@/components/common/StatusBadge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Primary navigation, each with the icon shown in the reference design. */
export const NAV_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/live-fleet", label: "Live Fleet", icon: Truck },
  { to: "/track", label: "Track", icon: Waypoints },
  { to: "/video-monitor", label: "Video Monitor", icon: Video },
  { to: "/playback", label: "Playback", icon: PlayCircle },
  { to: "/reports", label: "Reports", icon: ClipboardList },
  { to: "/operations", label: "Operations", icon: Settings2 },
];

type MoreEntry = { label: string; icon: typeof Building2; to?: string };
const MORE_SECTIONS: { title: string; entries: MoreEntry[] }[] = [
  { title: "Fleet Administration", entries: [
    { label: "Companies", icon: Building2 },
    { label: "Motorcades", icon: Waypoints },
    { label: "Vehicles", icon: Truck, to: "/vehicles" },
    { label: "Devices", icon: Cpu },
    { label: "Device Communication", icon: RadioTower },
    { label: "SIM Inventory", icon: Smartphone },
    { label: "Drivers", icon: UserRound },
    { label: "Unassigned Devices", icon: Package },
    { label: "Assignments", icon: Link2 },
    { label: "Alerts & Events", icon: Bell, to: "/alerts" },
    // Vehicle Management is the same existing /vehicles destination, so it is not duplicated.
  ] },
  { title: "Administration", entries: [
    { label: "Users", icon: UsersRound },
    { label: "Roles & Permissions", icon: ShieldCheck },
    { label: "Audit History", icon: Fingerprint },
    { label: "Console Experience", icon: SlidersHorizontal },
  ] },
  { title: "Platform & Workspaces", entries: [
    { label: "Server Control", icon: ServerCog, to: "/server" },
    { label: "Client Workspaces", icon: Cloud },
    { label: "Signed Licenses", icon: KeyRound },
    { label: "Branding & Domains", icon: Building2 },
    { label: "Passenger Tracking", icon: MapPinned },
    { label: "Map Providers", icon: Map },
    { label: "AI & Safety Policies", icon: ShieldCheck },
    { label: "Report Configuration", icon: FileCog, to: "/reports" },
    { label: "Security & Users", icon: UsersRound },
    { label: "Configuration", icon: SlidersHorizontal },
    { label: "Runtime Topology", icon: Waypoints },
    { label: "Storage & Deployment", icon: Database },
    { label: "Media Capacity", icon: HardDrive },
    { label: "Backup Center", icon: Database },
    { label: "Data Recovery", icon: CircleHelp },
  ] },
];

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 28 28" className="size-7 shrink-0" aria-hidden="true">
        <rect width="28" height="28" rx="6" fill="#1f6feb" />
        <path d="M6 20 C10 8, 18 22, 22 8" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="6" cy="20" r="2.2" fill="#ffffff" />
        <circle cx="22" cy="8" r="2.2" fill="#ffffff" />
      </svg>
      <div className="leading-none">
        <div className="text-sm font-bold tracking-[0.12em] text-white">ROADLENZ</div>
        <div className="mt-0.5 hidden text-xs font-semibold tracking-[0.22em] text-navy-300 2xl:block">SMART VEHICLE INTELLIGENCE</div>
      </div>
    </div>
  );
}

function VehicleSearch() {
  const { vehicles, selectVehicle } = useFleet();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const results = useMemo(() => (query.trim() ? filterVehicles(vehicles, { query }).slice(0, 8) : []), [vehicles, query]);

  const go = (plate: string) => {
    selectVehicle(plate, { fly: true });
    setQuery("");
    setOpen(false);
    navigate("/live-fleet");
  };

  return (
    <div className="relative hidden md:block">
      <div className="flex h-8 w-44 items-center gap-2 rounded-md border border-white/15 bg-white/5 px-2.5 transition-colors focus-within:border-electric-400 focus-within:bg-white/10 2xl:w-56">
        <Search className="size-3.5 shrink-0 text-navy-300" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) go(results[0].plate);
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Search vehicle no."
          aria-label="Search vehicle registration"
          className="w-full bg-transparent text-xs text-white placeholder:text-navy-300 outline-none"
        />
      </div>
      {open && query.trim() && (
        <div className="absolute right-0 top-9 z-[1100] w-80 rounded-md border border-navy-200 bg-white p-1 shadow-lg">
          {results.length === 0 ? (
            <div className="px-2 py-3 text-xs text-navy-500">No vehicle matches “{query}”.</div>
          ) : (
            results.map((v) => (
              <button
                key={v.plate}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(v.plate);
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-navy-900 hover:bg-navy-50"
              >
                <StatusDot status={v.status} />
                <span className="text-xs font-semibold">{v.plate}</span>
                <span className="min-w-0 truncate text-xs text-navy-500">
                  {v.company} · {v.location}
                </span>
                <span className={cn("ml-auto text-xs font-medium", STATUS_META[v.status].text)}>{STATUS_META[v.status].label}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function NotificationsMenu() {
  const [unread, setUnread] = useState(2);
  const items = ALARM_EVENTS.slice(0, 4);
  return (
    <DropdownMenu onOpenChange={(open) => open && setUnread(0)}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="relative flex size-8 items-center justify-center rounded-md text-navy-200 hover:bg-white/10 hover:text-white" aria-label="Notifications">
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-st-alarm px-0.5 text-xs font-bold text-white">
              {unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        {items.map((a) => (
          <DropdownMenuItem key={a.id} className="items-start py-2" onSelect={() => undefined}>
            <span
              className={cn(
                "mt-1 size-1.5 shrink-0 rounded-full",
                a.priority === "High" ? "bg-st-alarm" : a.priority === "Medium" ? "bg-st-parked" : "bg-st-driving"
              )}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-navy-900">
                {a.type} · <span className="font-semibold">{a.plate}</span>
              </span>
              <span className="block text-xs text-navy-500">
                {a.location} · {fmtTime(a.time)}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <NavLink to="/alerts" className="justify-center font-medium text-electric-600">
            View all alerts
          </NavLink>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProfileMenu() {
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex h-8 items-center gap-2 rounded-md px-1.5 text-left hover:bg-white/10" aria-label="Profile menu">
          <span className="flex size-6 items-center justify-center rounded-full bg-electric-500 text-xs font-bold text-white">AK</span>
          <span className="hidden leading-tight xl:block">
            <span className="block text-xs font-medium text-white">Arun Kumar</span>
            <span className="block text-xs text-navy-300">Fleet Manager</span>
          </span>
          <ChevronDown className="size-3.5 text-navy-300" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuLabel>Arun Kumar · Fleet Manager</DropdownMenuLabel>
        <div className="px-2 pb-2 text-xs text-navy-500">RoadLenz Logistics · Chennai Region</div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/operations")}>
          <User className="size-3.5 text-navy-500" /> My profile
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/server")}>
          <Radio className="size-3.5 text-navy-500" /> System status
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/operations")}>
          <Settings className="size-3.5 text-navy-500" /> Preferences
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <LogOut className="size-3.5 text-navy-500" /> Sign out (demo session)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MoreSections() {
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3" aria-label="More navigation sections">
    {MORE_SECTIONS.map((section) => <details key={section.title} open={!isMobile ? true : undefined} className="min-w-0 rounded-md border border-navy-100 bg-white">
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between rounded-t-md px-3 py-2 text-xs font-semibold uppercase tracking-wide text-navy-800 hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-electric-500 [&::-webkit-details-marker]:hidden">
        {section.title}<ChevronDown className="size-4 shrink-0 text-navy-400 transition-transform open:rotate-180"/>
      </summary>
      <div className="space-y-0.5 px-1.5 pb-1.5">
        {section.entries.map((entry) => {
          const Icon = entry.icon;
          const rowClass = "flex min-h-9 w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-navy-800 outline-none transition-colors hover:bg-navy-50 focus-visible:ring-2 focus-visible:ring-electric-500";
          return entry.to ? <DropdownMenuItem key={entry.label} asChild className="p-0 focus:bg-transparent data-[highlighted]:bg-transparent">
            <NavLink to={entry.to} className={rowClass}><Icon className="size-4 shrink-0 text-navy-500"/><span className="min-w-0 flex-1">{entry.label}</span></NavLink>
          </DropdownMenuItem> : <DropdownMenuItem key={entry.label} disabled title="This module does not have a route in the current build" className={cn(rowClass, "cursor-not-allowed text-navy-500 opacity-60 hover:bg-transparent focus:bg-transparent data-[highlighted]:bg-transparent")}>
            <Icon className="size-4 shrink-0 text-navy-400"/><span className="min-w-0 flex-1">{entry.label}</span><span className="shrink-0 text-xs font-normal text-navy-400">Unavailable</span>
          </DropdownMenuItem>;
        })}
      </div>
    </details>)}
  </div>;
}

export function TopNav() {
  return (
    <header className="flex h-[52px] shrink-0 items-center gap-3 overflow-hidden bg-navy-900 px-3 text-white 2xl:gap-5 2xl:px-4">
      <NavLink to="/dashboard" className="shrink-0" aria-label="ROADLENZ home">
        <Logo />
      </NavLink>

      <nav className="hidden h-full min-w-0 items-center gap-0.5 xl:flex" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) =>
                cn(
                  "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1.5 text-xs transition-colors [&_svg]:size-[17px]",
                  isActive
                    ? "bg-electric-500 font-semibold text-white shadow-sm"
                    : "text-navy-200 hover:text-white"
                )
              }
            >
              <Icon />
              {item.label}
            </NavLink>
          );
        })}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-navy-200 hover:text-white [&_svg]:size-[17px]"
            >
              <MoreHorizontal />
              More
              <ChevronDown className="!size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-[min(1080px,calc(100vw-24px))] max-h-[calc(100dvh-72px)] overflow-y-auto p-2">
            <div className="mb-2 flex items-center justify-between border-b border-navy-100 px-2 pb-2">
              <div><p className="text-sm font-semibold text-navy-900">More modules</p><p className="text-xs text-navy-500">Fleet administration, platform and workspace tools</p></div>
              <span className="rounded border border-navy-200 bg-navy-50 px-2 py-1 text-xs text-navy-600">Unavailable routes are disabled</span>
            </div>
            <MoreSections />
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="flex size-8 shrink-0 items-center justify-center rounded-md text-navy-200 hover:bg-white/10 hover:text-white xl:hidden" aria-label="Open navigation menu">
            <MoreHorizontal className="size-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[min(420px,calc(100vw-20px))] max-h-[calc(100dvh-72px)] overflow-y-auto p-2">
          <DropdownMenuLabel>ROADLENZ navigation</DropdownMenuLabel>
          <div className="grid grid-cols-2 gap-1">
            {NAV_ITEMS.map((item) => { const Icon = item.icon; return <DropdownMenuItem key={item.to} asChild className="min-h-10 text-sm"><NavLink to={item.to} className="flex w-full items-center gap-2"><Icon className="size-4 shrink-0"/>{item.label}</NavLink></DropdownMenuItem>; })}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-navy-800">More</DropdownMenuLabel>
          <MoreSections />
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <VehicleSearch />
        <NotificationsMenu />
        <ProfileMenu />
      </div>
    </header>
  );
}
