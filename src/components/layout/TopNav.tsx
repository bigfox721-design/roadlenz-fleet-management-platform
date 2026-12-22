import { useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Building2,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  PlayCircle,
  Radio,
  Search,
  ServerCog,
  Settings,
  Truck,
  User,
  Video,
  Waypoints,
  Settings2,
} from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { usePreferences } from "@/context/PreferencesContext";
import { ALARM_EVENTS } from "@/data/fleetData";
import { MORE_MENU_GROUPS } from "@/data/moreNavigation";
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
  { to: "/administration/users", label: "Admin", icon: Settings },
];

const MORE_SECTIONS = MORE_MENU_GROUPS;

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
        <div className="text-[15px] font-bold tracking-[0.12em] text-white">ROADLENZ</div>
        <div className="mt-0.5 text-[9px] font-semibold tracking-[0.22em] text-navy-300">UNIFIED PRO</div>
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
  const { preferences } = usePreferences();
  const items = ALARM_EVENTS.filter((event) => !preferences.criticalOnly || event.priority === "High").slice(0, 4);
  if (!preferences.inAppAlerts) return null;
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
        <div className="px-2 pb-1 text-[10px] text-navy-500">Email alerts preference: {preferences.emailAlerts ? "On" : "Off"} · email delivery is not connected.</div>
        {items.length === 0 && <div className="px-2 py-3 text-xs text-navy-500">No high-priority demo alerts are available.</div>}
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
  const location = useLocation();
  const accountRouteActive = ["/profile", "/preferences", "/system-status"].includes(location.pathname);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn("flex h-8 items-center gap-2 rounded-md px-1.5 text-left hover:bg-white/10", accountRouteActive && "bg-white/10")} aria-label="Profile menu" aria-current={accountRouteActive ? "page" : undefined}>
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
        <DropdownMenuItem asChild>
          <NavLink to="/profile" className={({isActive})=>cn(isActive&&"bg-navy-50 font-medium text-electric-700")}><User className="size-3.5 text-navy-500" /> My Profile</NavLink>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <NavLink to="/preferences" className={({isActive})=>cn(isActive&&"bg-navy-50 font-medium text-electric-700")}><Settings className="size-3.5 text-navy-500" /> Preferences</NavLink>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <NavLink to="/system-status" className={({isActive})=>cn(isActive&&"bg-navy-50 font-medium text-electric-700")}><Radio className="size-3.5 text-navy-500" /> System Status</NavLink>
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
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  return <div className="space-y-0.5" aria-label="More navigation sections">
    {MORE_SECTIONS.map((section) => {
      const expanded = expandedGroup === section.title;
      const panelId = `more-group-${section.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      return <section key={section.title} className="border-b border-navy-100 last:border-b-0">
        <DropdownMenuItem aria-expanded={expanded} aria-controls={expanded ? panelId : undefined} onSelect={(event) => { event.preventDefault(); setExpandedGroup(expanded ? null : section.title); }} className={cn("flex min-h-9 w-full justify-between gap-2 rounded px-2.5 text-left text-xs font-semibold uppercase tracking-wide text-navy-800 hover:bg-navy-50 data-[highlighted]:bg-navy-50", expanded && "text-electric-800")}>
          <span>{section.title}</span><ChevronDown className={cn("size-3.5 shrink-0 text-navy-400 transition-transform", expanded && "rotate-180 text-electric-700")}/>
        </DropdownMenuItem>
        {expanded&&<div id={panelId} className="space-y-0.5 pb-1 pl-1.5" role="region" aria-label={section.title}>
          {section.items.map((entry) => {
            const Icon = entry.icon;
            const rowClass = "flex min-h-[35px] w-full items-center gap-2 rounded px-2 text-left text-sm text-navy-800 outline-none transition-colors hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-electric-500";
            return <DropdownMenuItem key={entry.id} asChild className="p-0 focus:bg-transparent data-[highlighted]:bg-transparent">
              <NavLink to={entry.path} className={({ isActive }) => cn(rowClass, isActive && "bg-blue-50 font-medium text-electric-800")}><Icon className="size-3.5 shrink-0 text-navy-500"/><span className="min-w-0 flex-1">{entry.label}</span></NavLink>
            </DropdownMenuItem>;
          })}
        </div>}
      </section>;
    })}
  </div>;
}

const MORE_SECTION_META = [
  { subtitle: "Manage companies, vehicles and users", icon: Building2 },
  { subtitle: "Access platform and workspace tools", icon: ServerCog },
];

function MoreMegaMenu() {
  return <div className="max-h-[min(78dvh,680px)] overflow-y-auto px-4 py-3 sm:px-5" aria-label="More navigation sections">
    {MORE_SECTIONS.map((section, index) => {
      const meta = MORE_SECTION_META[index];
      const CategoryIcon = meta.icon;
      return <section key={section.title} className={cn(index > 0 && "mt-3 border-t border-navy-200 pt-3")}>
        <div className="mb-2.5 flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-electric-700"><CategoryIcon className="size-5" strokeWidth={2}/></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-5 text-navy-900">{section.title}</span>
            <span className="block text-xs leading-4 text-navy-500">{meta.subtitle}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 rotate-180 text-electric-700" aria-hidden="true"/>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5" role="region" aria-label={section.title}>
          {section.items.map((entry) => {
            const Icon = entry.icon;
            return <DropdownMenuItem key={entry.id} asChild className="min-h-8 rounded-md p-0 focus:bg-blue-50 data-[highlighted]:bg-blue-50">
              <NavLink to={entry.path} className={({ isActive }) => cn("flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-xs text-navy-800 outline-none transition-colors", isActive && "bg-blue-50 font-medium text-electric-800")}>
                <Icon className="size-4 shrink-0 text-electric-700" strokeWidth={1.9}/><span className="min-w-0 truncate">{entry.label}</span>
              </NavLink>
            </DropdownMenuItem>;
          })}
        </div>
      </section>;
    })}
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
          <DropdownMenuContent align="end" sideOffset={6} className="w-[min(720px,calc(100vw-24px))] overflow-hidden rounded-xl border border-navy-200 bg-white p-0 shadow-xl shadow-navy-950/15">
            <MoreMegaMenu />
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="flex size-8 shrink-0 items-center justify-center rounded-md text-navy-200 hover:bg-white/10 hover:text-white xl:hidden" aria-label="Open navigation menu">
            <MoreHorizontal className="size-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[min(300px,calc(100vw-20px))] max-h-[70dvh] overflow-y-auto p-2">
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
