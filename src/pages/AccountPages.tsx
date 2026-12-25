import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Activity, Bell, Check, ChevronRight, CircleHelp, Clock3, Database, LayoutDashboard, Moon, Server, Settings2, ShieldCheck, Sun, UserRound, Wifi } from "lucide-react";
import { BackButton } from "@/components/common/BackButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/utils/cn";
import { fmtDateTime } from "@/lib/format";
import { usePreferences, type Preferences } from "@/context/PreferencesContext";

const PROFILE_KEY = "roadlenz-demo-profile-v1";
const profileDefaults = { name: "Arun Kumar", email: "arun.kumar@roadlenz.example", role: "Fleet Manager", designation: "Fleet Operations Manager", company: "RoadLenz Logistics", region: "Chennai Region", phone: "+91 98765 43210", employeeId: "RL-CHN-2048", accountType: "Company administrator", memberSince: "January 2024" };
type Profile = typeof profileDefaults;
function readStored<T>(key: string, fallback: T): T { try { const parsed = JSON.parse(localStorage.getItem(key) ?? "null"); return parsed && typeof parsed === "object" ? { ...fallback, ...parsed } : fallback; } catch { return fallback; } }

function Workspace({ title, subtitle, breadcrumb, children, actions }: { title: string; subtitle: string; breadcrumb: string; children: ReactNode; actions?: ReactNode }) {
  return <div className="scroll-thin h-full min-h-0 w-full overflow-y-auto bg-page px-4 py-3.5 sm:px-5">
    <div className="mx-auto w-full max-w-[1280px] space-y-4 pb-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <BackButton fallbackTo="/dashboard" />
          <div className="min-w-0"><p className="text-[11px] leading-4 font-medium text-navy-500">{breadcrumb}</p><h1 className="text-lg leading-5 font-semibold tracking-tight text-navy-900">{title}</h1><p className="text-xs leading-4 text-navy-600">{subtitle}</p></div>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  </div>;
}
function Panel({ title, description, icon: Icon, children, className }: { title: string; description?: string; icon: typeof UserRound; children: ReactNode; className?: string }) {
  return <section className={cn("rounded-lg border border-navy-200 bg-white shadow-sm", className)}><div className="flex items-center gap-2.5 border-b border-navy-100 px-4 py-3"><span className="flex size-8 items-center justify-center rounded-md bg-electric-50 text-electric-700"><Icon className="size-4"/></span><div><h2 className="text-sm font-semibold text-navy-900">{title}</h2>{description&&<p className="text-xs text-navy-500">{description}</p>}</div></div><div className="p-4">{children}</div></section>;
}
function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <label className="block space-y-1"><span className="text-xs font-medium text-navy-700">{label}</span><Input type={type} value={value} onChange={event => onChange(event.target.value)} className="h-8 text-xs" /></label>;
}
function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  return <label className="block space-y-1"><span className="text-xs font-medium text-navy-700">{label}</span><select value={value} onChange={event => onChange(event.target.value)} className="h-8 w-full rounded-md border border-navy-200 bg-white px-2 text-xs text-navy-900 outline-none focus:border-electric-400 focus:ring-2 focus:ring-electric-100">{options.map(option=><option key={option}>{option}</option>)}</select></label>;
}
function SavedNote({ text }: { text: string }) { return text ? <span role="status" className="flex items-center gap-1 text-xs text-emerald-700"><Check className="size-3.5"/>{text}</span> : null; }

export function ProfilePage() {
  const [profile, setProfile] = useState<Profile>(() => readStored(PROFILE_KEY, profileDefaults));
  const [saved, setSaved] = useState("");
  const set = (key: keyof Profile, value: string) => { setProfile(current => ({ ...current, [key]: value })); setSaved(""); };
  const save = () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); setSaved("Profile saved on this device."); } catch { setSaved("Could not save in this browser."); } };
  return <Workspace title="My Profile" breadcrumb="Account / My Profile" subtitle="Manage the details associated with your ROADLENZ account." actions={<Button onClick={save}>Save Profile</Button>}>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
      <div className="space-y-4">
        <Panel title="Profile details" description="Your name and contact details used across the workspace." icon={UserRound}>
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-navy-100 bg-navy-50/60 p-3">
            <div className="flex size-14 items-center justify-center rounded-full bg-electric-500 text-lg font-semibold text-white ring-4 ring-electric-50" aria-label="Arun Kumar profile avatar">{profile.name.split(/\s+/).map(part=>part[0]).slice(0,2).join("").toUpperCase()}</div>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-navy-900">Profile photo</p><p className="text-xs text-navy-500">Avatar generated from your initials for this demo account.</p></div>
            <span className="rounded border border-navy-200 bg-white px-2 py-1 text-[11px] text-navy-500">Demo avatar</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" value={profile.name} onChange={v=>set("name",v)}/><Field label="Email address" type="email" value={profile.email} onChange={v=>set("email",v)}/>
            <Field label="Role" value={profile.role} onChange={v=>set("role",v)}/><Field label="Designation" value={profile.designation} onChange={v=>set("designation",v)}/>
            <Field label="Company" value={profile.company} onChange={v=>set("company",v)}/><Field label="Region" value={profile.region} onChange={v=>set("region",v)}/>
            <Field label="Contact number" type="tel" value={profile.phone} onChange={v=>set("phone",v)}/>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3"><Button onClick={save}>Save Profile</Button><SavedNote text={saved}/></div>
        </Panel>
      </div>
      <Panel title="Account information" description="Account metadata for this local demonstration." icon={ShieldCheck}>
        <dl className="divide-y divide-navy-100">{[["Account ID",profile.employeeId],["Account type",profile.accountType],["Company",profile.company],["Region",profile.region],["Member since",profile.memberSince],["Authentication","Demo session · no identity provider"]].map(([label,value])=><div key={label} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0"><dt className="text-xs text-navy-500">{label}</dt><dd className="max-w-[65%] text-right text-xs font-medium text-navy-800">{value}</dd></div>)}</dl>
        <div className="mt-4 rounded-md border border-blue-100 bg-blue-50/70 p-3 text-xs leading-5 text-navy-700"><CircleHelp className="mr-1 inline size-3.5 text-electric-700"/>This workspace uses locally stored demo account details. Profile edits are saved only in this browser.</div>
      </Panel>
    </div>
  </Workspace>;
}

export function PreferencesPage() {
  const { preferences: prefs, updatePreference, savePreferences, resetPreferences } = usePreferences();
  const [saved,setSaved] = useState("");
  const update = <K extends keyof Preferences>(key:K,value:Preferences[K]) => { updatePreference(key,value); setSaved("Saved automatically on this device."); };
  const save = () => { setSaved(savePreferences() ? "Preferences saved on this device." : "Could not save in this browser."); };
  const reset = () => { resetPreferences(); setSaved("Preferences reset to defaults."); };
  const toggle = (label:string,key:"emailAlerts"|"inAppAlerts"|"criticalOnly"|"showFleetSummary"|"showRecentActivity"|"compactDashboard") => <label key={key} className="flex cursor-pointer items-center justify-between gap-3 py-2"><span className="text-xs text-navy-800">{label}</span><input type="checkbox" checked={prefs[key]} onChange={event=>update(key,event.target.checked)} className="size-4 accent-electric-600"/></label>;
  return <Workspace title="Preferences" breadcrumb="Account / Preferences" subtitle="Set your display, locale and dashboard defaults." actions={<><Button variant="outline" onClick={reset}>Reset</Button><Button onClick={save}>Save Changes</Button></>}>
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <Panel title="Appearance & locale" description="Choose how ROADLENZ is presented to you." icon={Sun}>
          <div className="grid gap-3 sm:grid-cols-2"><SelectField label="Theme" value={prefs.theme} onChange={v=>update("theme",v as Preferences["theme"])} options={["System","Light","Dark"]}/><SelectField label="Language" value={prefs.language} onChange={v=>update("language",v as Preferences["language"])} options={["English (India)","English (United Kingdom)","English (United States)","தமிழ்"]}/><SelectField label="Timezone" value={prefs.timezone} onChange={v=>update("timezone",v as Preferences["timezone"])} options={["Asia/Kolkata","UTC","Asia/Dubai","Europe/London","America/New_York"]}/><SelectField label="Date format" value={prefs.dateFormat} onChange={v=>update("dateFormat",v as Preferences["dateFormat"])} options={["DD MMM YYYY","DD/MM/YYYY","MM/DD/YYYY","YYYY-MM-DD"]}/><SelectField label="Time format" value={prefs.timeFormat} onChange={v=>update("timeFormat",v as Preferences["timeFormat"])} options={["12-hour","24-hour"]}/></div>
          <p className="mt-3 text-[11px] text-navy-500"><Moon className="mr-1 inline size-3.5"/>Theme applies application-wide immediately. Locale, timezone and date/time formats update supported date, clock and number displays; untranslated interface labels remain English.</p>
        </Panel>
        <Panel title="Notifications" description="Select the updates you want to receive." icon={Bell}><div className="divide-y divide-navy-100">{toggle("Email notifications","emailAlerts")}{toggle("In-app notifications","inAppAlerts")}{toggle("Critical alerts only","criticalOnly")}</div><p className="mt-3 rounded border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-4 text-amber-900">Email delivery is not connected in this browser demo. This setting saves your delivery preference; it does not send email.</p></Panel>
      </div>
      <Panel title="Dashboard display" description="Choose which overview modules appear in your dashboard." icon={LayoutDashboard}>
        <div className="divide-y divide-navy-100">{toggle("Fleet summary cards","showFleetSummary")}{toggle("Recent activity","showRecentActivity")}{toggle("Compact dashboard layout","compactDashboard")}</div>
        <div className="mt-4 rounded-md border border-navy-100 bg-navy-50 p-3 text-xs leading-5 text-navy-600"><Settings2 className="mr-1 inline size-3.5"/>Dashboard visibility and density settings take effect on your Fleet Operations Overview.</div>
      </Panel>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-3 rounded-lg border border-navy-200 bg-white p-3"><SavedNote text={saved}/><Button variant="outline" onClick={reset}>Reset</Button><Button onClick={save}>Save Changes</Button></div>
  </Workspace>;
}

const demoServices = [
  { name:"Application availability", detail:"ROADLENZ web application", icon:Wifi, state:"Available" },
  { name:"Server status", detail:"Demo server node · Chennai region", icon:Server, state:"Operational" },
  { name:"Database connectivity", detail:"Demo database connection indicator", icon:Database, state:"Connected" },
  { name:"API / service status", detail:"Frontend service checks · simulated", icon:Activity, state:"Operational" },
  { name:"Background services", detail:"Scheduled processing · simulated", icon:Clock3, state:"Operational" },
];
export function SystemStatusPage() {
  const [checkedAt,setCheckedAt] = useState(()=>new Date());
  const location=useLocation();
  useEffect(()=>{ setCheckedAt(new Date()); },[location.key]);
  const refresh=()=>setCheckedAt(new Date());
  return <Workspace title="System Status" breadcrumb="Account / System Status" subtitle="Service health indicators for the ROADLENZ workspace." actions={<Button variant="outline" onClick={refresh}><Activity className="size-3.5"/>Check again</Button>}>
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3"><div className="flex items-start gap-2.5"><span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-800"><CircleHelp className="size-4"/></span><div><p className="text-sm font-semibold text-amber-950">Demonstration status — not live monitoring</p><p className="text-xs leading-5 text-amber-900">These indicators are illustrative sample data. No production server, database or service monitoring integrations are connected.</p></div></div></div>
    <section className="rounded-lg border border-navy-200 bg-white p-4 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Check className="size-5"/></span><div><p className="text-[11px] font-medium uppercase tracking-wide text-navy-500">Overall platform status</p><h2 className="text-base font-semibold text-navy-900">Demo services operational</h2></div></div><div className="text-left sm:text-right"><p className="text-[11px] text-navy-500">Last checked</p><p className="text-xs font-medium text-navy-800">{fmtDateTime(checkedAt.toISOString())}</p></div></div></section>
    <Panel title="Service health" description="Individual demo indicators by platform area." icon={Activity}>
      <div className="divide-y divide-navy-100">{demoServices.map(service=>{const Icon=service.icon;return <div key={service.name} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"><span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-navy-50 text-navy-600"><Icon className="size-4"/></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-navy-900">{service.name}</p><p className="text-[11px] text-navy-500">{service.detail}</p></div><span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800"><span className="size-1.5 rounded-full bg-emerald-500"/>{service.state}</span></div>})}</div>
    </Panel>
    <p className="flex items-center gap-1.5 text-[11px] text-navy-500"><ChevronRight className="size-3.5"/>Status labels are demo indicators and do not confirm real production availability.</p>
  </Workspace>;
}
