import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useFleet } from "@/context/FleetContext";
import { ALARM_EVENTS } from "@/data/fleetData";
import { COMPANIES, GEOFENCES } from "@/data/vehicles";
import {
  CATEGORY_COUNTS,
  REPORT_CATALOG,
  REPORT_CATEGORIES,
  REPORT_TYPE_OPTIONS,
  type ReportCatalogItem,
  type ReportCategoryId,
  type ReportType,
} from "@/data/reportCatalog";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { cn } from "@/utils/cn";
import {
  AlertCircle, Archive, Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, ClipboardList, Clock3, Database, Download,
  Filter, FolderOpen, Heart, History, ListFilter, Menu, Pin, Plus, RefreshCw,
  Search, Settings2, Star, Truck, X,
} from "lucide-react";

type NavView = "all" | "quick" | ReportCategoryId | "my-reports" | "scheduled" | "favourites" | "frequent" | "recent";
type Period = "today" | "yesterday" | "last7" | "last30" | "thisWeek" | "previousWeek" | "thisMonth" | "previousMonth" | "last3" | "last6" | "thisYear" | "previousYear" | "custom" | "date" | "month" | "year";
type DateBounds = { start: string; end: string };
type MyFileTab = "All Files" | "Daily" | "Weekly" | "Monthly" | "Custom" | "Shared" | "Archived";

const STORAGE_FAV = "roadlenz-reports-favourites-v1";
const STORAGE_PIN = "roadlenz-reports-pinned-v1";
const STORAGE_RECENT = "roadlenz-reports-recent-v1";
const PAGE_SIZE = 12;
const STATUS = "Demo source · simulated";
const GENERATED_KEY = "roadlenz-demo-generated-reports-v1";
type GeneratedReport = { id: string; title: string; category: string; period: string; scope?: string; createdAt: string; filename: string; csv: string; archived?: boolean };
function loadGenerated(): GeneratedReport[] { try { const value = JSON.parse(localStorage.getItem(GENERATED_KEY) ?? "[]"); return Array.isArray(value) ? value : []; } catch { return []; } }
function csvCell(value: unknown) { return `\"${String(value ?? "").replace(/\"/g, "\"\"")}\"`; }
function downloadCsvFile(filename:string,csv:string){const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const link=document.createElement("a");link.href=url;link.download=filename;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
const PERIODS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" }, { id: "yesterday", label: "Yesterday" },
  { id: "last7", label: "Last 7 Days" }, { id: "last30", label: "Last 30 Days" },
  { id: "thisWeek", label: "This Week" }, { id: "previousWeek", label: "Previous Week" },
  { id: "thisMonth", label: "This Month" }, { id: "previousMonth", label: "Previous Month" },
  { id: "last3", label: "Last 3 Months" }, { id: "last6", label: "Last 6 Months" },
  { id: "thisYear", label: "This Year" }, { id: "previousYear", label: "Previous Year" },
  { id: "date", label: "Specific Date" }, { id: "month", label: "Month & Year" },
  { id: "year", label: "Full Year" }, { id: "custom", label: "Custom Date Range" },
];
const FILE_TABS: MyFileTab[] = ["All Files", "Daily", "Weekly", "Monthly", "Custom", "Shared", "Archived"];

function iso(d: Date) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function plusDays(n: number, source = new Date()) { const d = new Date(source); d.setDate(d.getDate()+n); return d; }
function monthRange(y: number,m: number): DateBounds { return {start:iso(new Date(y,m,1)),end:iso(new Date(y,m+1,0))}; }
function boundsFor(period: Period, month: string, year: number): DateBounds {
  const now=new Date(), today=iso(now), firstOfThisWeek=new Date(now); firstOfThisWeek.setDate(now.getDate()-(now.getDay()+6)%7);
  if(period==="today") return {start:today,end:today};
  if(period==="yesterday"){const d=iso(plusDays(-1));return {start:d,end:d};}
  if(period==="last7") return {start:iso(plusDays(-6)),end:today};
  if(period==="last30") return {start:iso(plusDays(-29)),end:today};
  if(period==="thisWeek") return {start:iso(firstOfThisWeek),end:today};
  if(period==="previousWeek"){const s=plusDays(-7,firstOfThisWeek);return {start:iso(s),end:iso(plusDays(6,s))};}
  if(period==="thisMonth") return {start:iso(new Date(now.getFullYear(),now.getMonth(),1)),end:today};
  if(period==="previousMonth") return monthRange(now.getFullYear(),now.getMonth()-1);
  if(period==="last3"||period==="last6") return {start:iso(new Date(now.getFullYear(),now.getMonth()-(period==="last3"?2:5),1)),end:today};
  if(period==="thisYear") return {start:`${now.getFullYear()}-01-01`,end:today};
  if(period==="previousYear") return {start:`${now.getFullYear()-1}-01-01`,end:`${now.getFullYear()-1}-12-31`};
  if(period==="month"){const [y,m]=month.split("-").map(Number);return monthRange(y||now.getFullYear(),(m||now.getMonth()+1)-1);}
  if(period==="year") return {start:`${year}-01-01`,end:`${year}-12-31`};
  return {start:today,end:today};
}
function loadList(key:string):string[]{try{const x=JSON.parse(localStorage.getItem(key)??"[]");return Array.isArray(x)?x.filter((v):v is string=>typeof v==="string"):[]}catch{return[]}}
function humanDate(value:string){return value?new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(new Date(`${value}T12:00:00`)):"Choose date";}
function fullPeriod(b:DateBounds,from:string,to:string){return `${humanDate(b.start)} ${from} – ${humanDate(b.end)} ${to}`;}

export default function ReportsAnalyticsPage(){
  const {vehicles}=useFleet();
  const [searchParams,setSearchParams]=useSearchParams();
  const [nav,setNav]=useState<NavView>("all");
  const [navCollapsed,setNavCollapsed]=useState(()=>typeof window!=="undefined"&&window.innerWidth<768);
  useEffect(()=>{const sync=()=>setNavCollapsed(window.innerWidth<768);sync();window.addEventListener("resize",sync);return()=>window.removeEventListener("resize",sync);},[]);
  const [query,setQuery]=useState("");
  const [reportType,setReportType]=useState<ReportType|"all">("all");
  const [vehicleFilter,setVehicleFilter]=useState("all");
  const [statusFilter,setStatusFilter]=useState("all");
  const [period,setPeriod]=useState<Period>("last30");
  const [bounds,setBounds]=useState<DateBounds>(()=>boundsFor("last30","",new Date().getFullYear()));
  const [fromTime,setFromTime]=useState("00:00");
  const [toTime,setToTime]=useState("23:59");
  const [month,setMonth]=useState(()=>`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,"0")}`);
  const [year,setYear]=useState(new Date().getFullYear());
  const [periodMenu,setPeriodMenu]=useState(false);
  const [favourites,setFavourites]=useState(()=>loadList(STORAGE_FAV));
  const [pinned,setPinned]=useState(()=>loadList(STORAGE_PIN));
  const [recent,setRecent]=useState(()=>loadList(STORAGE_RECENT));
  const [sort,setSort]=useState<"title"|"category"|"status">("title");
  const [descending,setDescending]=useState(false);
  const [page,setPage]=useState(1);
  const [activeReport,setActiveReport]=useState<ReportCatalogItem|null>(null);
  const [detailReport,setDetailReport]=useState<ReportCatalogItem|null>(null);
  const [company,setCompany]=useState("all");
  const [vehicleMode,setVehicleMode]=useState<"all"|"selected">("all");
  const [selectedVehicles,setSelectedVehicles]=useState<string[]>([]);
  const [vehicleSearch,setVehicleSearch]=useState("");
  const [group,setGroup]=useState("none");
  const [extraFilters,setExtraFilters]=useState<Record<string,string>>({driver:"all",device:"all",status:"all",alarm:"all",geofence:"all",channel:"all"});
  const [myTab,setMyTab]=useState<MyFileTab>("All Files");
  const [notice,setNotice]=useState("");
  const [generated,setGenerated]=useState<GeneratedReport[]>(loadGenerated);
  useEffect(()=>{localStorage.setItem(GENERATED_KEY,JSON.stringify(generated));},[generated]);
  const generateDemoReport=(report:ReportCatalogItem)=>{
    let target=vehicleMode==="selected"?vehicles.filter(v=>selectedVehicles.includes(v.plate)):vehicles.filter(v=>company==="all"||v.company===company);
    const pickValue=(key:string)=>extraFilters[key]?.split(":").slice(1).join(":")??"";
    if(extraFilters.driver!=="all")target=target.filter(v=>v.driver===pickValue("driver"));
    if(extraFilters.device!=="all")target=target.filter(v=>v.deviceNo===pickValue("device"));
    if(extraFilters.status!=="all")target=target.filter(v=>v.status===pickValue("status"));
    if(extraFilters.channel!=="all")target=target.filter(v=>v.cameras.includes(pickValue("channel")));
    if(extraFilters.alarm!=="all"){
      const matchingAlarms=ALARM_EVENTS.filter(event=>event.type===pickValue("alarm"));
      target=target.filter(v=>matchingAlarms.some(event=>event.plate===v.plate));
    }
    const chosenGeofence=extraFilters.geofence!=="all"?GEOFENCES.find(g=>g.name===pickValue("geofence")):undefined;
    const geofenceDistance=(v:typeof vehicles[number],g:typeof GEOFENCES[number])=>Math.round(Math.hypot((v.lat-g.lat)*111_320,(v.lng-g.lng)*111_320*Math.cos(g.lat*Math.PI/180)));
    if(chosenGeofence)target=target.filter(v=>geofenceDistance(v,chosenGeofence)<=chosenGeofence.radiusM);
    const rows=target.map(v=>({Report:report.title,Registration:v.plate,Company:v.company,Driver:v.driver,Device:v.deviceNo,Status:v.status,Location:v.location,Speed_kmh:v.speed,Odometer_km:v.odometer,Fuel_percent:v.fuel,Alarm_Type:ALARM_EVENTS.find(event=>event.plate===v.plate)?.type??"—",Geofence:chosenGeofence?.name??"—",Geofence_Distance_m:chosenGeofence?geofenceDistance(v,chosenGeofence):"—",Camera_Channels:v.cameras.join("; "),Period_Start:bounds.start,Period_End:bounds.end,Data_Granularity:"Current snapshot; not historical",Data_Source:"Simulated demo fleet"}));
    const cols=Object.keys(rows[0]??{Report:"",Registration:"",Data_Granularity:"",Data_Source:""});
    const csv=[cols.map(csvCell).join(","),...rows.map(row=>cols.map(col=>csvCell((row as Record<string,unknown>)[col])).join(","))].join("\n");
    const filename=`${report.id}-${bounds.start}-to-${bounds.end}.csv`;
    const item:GeneratedReport={id:`${Date.now()}`,title:report.title,category:REPORT_CATEGORIES.find(c=>c.id===report.category)?.label??report.category,period:`${bounds.start} – ${bounds.end}`,scope:vehicleMode==="selected"?`${target.length} selected vehicle${target.length===1?"":"s"}`:company==="all"?`All companies · ${target.length} vehicles`:`${company} · ${target.length} vehicles`,createdAt:new Date().toISOString(),filename,csv};
    setGenerated(prev=>[item,...prev]);
    downloadCsvFile(filename,csv);
    setNotice(`Demo report created: ${filename}`);setActiveReport(null);setNav("my-reports");
  };

  useEffect(()=>{localStorage.setItem(STORAGE_FAV,JSON.stringify(favourites));},[favourites]);
  useEffect(()=>{localStorage.setItem(STORAGE_PIN,JSON.stringify(pinned));},[pinned]);
  useEffect(()=>{localStorage.setItem(STORAGE_RECENT,JSON.stringify(recent));},[recent]);
  useEffect(()=>{setPage(1);},[query,nav,reportType,vehicleFilter,statusFilter]);

  const dateError=useMemo(()=>!bounds.start||!bounds.end?"Select both start and end dates.":bounds.end<bounds.start?"End date cannot be before start date.":bounds.start===bounds.end&&toTime<fromTime?"End time must be later than start time for a single day.":"",[bounds,fromTime,toTime]);
  const filtered=useMemo(()=>{
    let list=REPORT_CATALOG.filter(r=>{
      const cat=REPORT_CATEGORIES.find(c=>c.id===r.category)?.label??"";
      const picked=vehicleFilter==="all"?null:vehicles.find(v=>v.plate===vehicleFilter);
      const needle=query.trim().toLowerCase();
      const hay=[r.title,r.description,r.type,cat,...r.keywords,...(r.aliases??[]),picked?.plate,picked?.company,picked?.deviceNo].filter(Boolean).join(" ").toLowerCase();
      const vehicleMatch=!!needle&&vehicles.some(v=>`${v.plate} ${v.company} ${v.deviceNo}`.toLowerCase().includes(needle));
      return (!needle||hay.includes(needle)||vehicleMatch)&&
        (nav==="all"||!REPORT_CATEGORIES.some(c=>c.id===nav)||REPORT_CATEGORIES.some(c=>c.id===nav&&r.category===c.id))&&
        (reportType==="all"||r.type===reportType)&&
        (statusFilter==="all"||statusFilter===STATUS)&&
        (nav!=="favourites"||favourites.includes(r.id))&&
        (nav!=="frequent"||pinned.includes(r.id))&&
        (nav!=="recent"||recent.includes(r.id))&&
        (nav!=="quick"||favourites.includes(r.id)||pinned.includes(r.id)||recent.includes(r.id));
    });
    return list.sort((a,b)=>{const aa=sort==="category"?a.category:sort==="status"?STATUS:a.title;const bb=sort==="category"?b.category:sort==="status"?STATUS:b.title;return aa.localeCompare(bb)*(descending?-1:1);});
  },[query,nav,vehicles,vehicleFilter,reportType,statusFilter,favourites,pinned,recent,sort,descending]);
  const totalPages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
  const visibleRows=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);

  const updatePeriod=(p:Period)=>{
    setPeriod(p);
    if(p==="custom"){setPeriodMenu(true);return;}
    if(p==="date"){const today=iso(new Date());setBounds({start:today,end:today});setPeriodMenu(true);return;}
    setBounds(boundsFor(p,month,year));
    setPeriodMenu(["month","year"].includes(p));
  };
  const updateConfigPeriod=(p:Period)=>{setPeriod(p);if(p==="date"){const today=iso(new Date());setBounds({start:today,end:today});return;}if(p!=="custom")setBounds(boundsFor(p,month,year));};
  const updateMonth=(v:string)=>{setMonth(v);setPeriod("month");const selectedYear=Number(v.slice(0,4))||year;setYear(selectedYear);setBounds(boundsFor("month",v,selectedYear));};
  const updateYear=(v:number,p:Period=period)=>{setYear(v);setPeriod(p);setBounds(boundsFor(p,month,v));};
  const openConfiguration=(r:ReportCatalogItem)=>{
    const scopedVehicle=vehicleFilter==="all"?undefined:vehicles.find(v=>v.plate===vehicleFilter);
    setActiveReport(r);setDetailReport(null);setPeriodMenu(false);setVehicleMode(scopedVehicle?"selected":"all");setCompany(scopedVehicle?.company??"all");setSelectedVehicles(scopedVehicle?[scopedVehicle.plate]:[]);setVehicleSearch("");setExtraFilters({driver:"all",device:"all",status:"all",alarm:"all",geofence:"all",channel:"all"});setGroup("none");
    setRecent(prev=>[r.id,...prev.filter(x=>x!==r.id)].slice(0,12));
  };
  useEffect(()=>{
    const shortcut=searchParams.get("report");
    if(!shortcut||activeReport)return;
    const map:Record<string,string>={mileage:"gps-distance",trip:"trip-summary",alarm:"gps-alarm",utilisation:"utilisation"};
    const report=REPORT_CATALOG.find(r=>r.id===(map[shortcut]??shortcut));
    if(report){setSearchParams({}, {replace:true});openConfiguration(report);}
  },[searchParams,activeReport,setSearchParams]);
  const clearFilters=()=>{setQuery("");setNav("all");setReportType("all");setVehicleFilter("all");setStatusFilter("all");};
  const toggleList=(list:string[],setter:(x:string[])=>void,id:string)=>setter(list.includes(id)?list.filter(x=>x!==id):[id,...list]);
  const configVehicles=vehicles.filter(v=>(company==="all"||v.company===company)&&(!vehicleSearch||`${v.plate} ${v.company} ${v.deviceNo}`.toLowerCase().includes(vehicleSearch.toLowerCase())));
  const availableDrivers=[...new Set(vehicles.filter(v=>company==="all"||v.company===company).map(v=>v.driver))].sort();
  const statusText=nav==="scheduled"?"Scheduling is unavailable until a scheduler and delivery service are connected.":"Generated demo reports are stored in this browser only; scheduled delivery is not connected.";

  return <div className="flex h-full min-h-0 flex-col overflow-hidden bg-page">
    <div className="shrink-0 border-b border-navy-200 bg-white px-4 py-2">
      <PageHeader breadcrumb="Analytics / Reports" title="Reports & Analytics" subtitle="Generate comprehensive fleet reports and gain valuable operational insights." actions={<div className="flex items-center gap-1.5"><label className="relative hidden w-[210px] sm:block"><Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-navy-400"/><input value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search reports globally" placeholder="Search reports or vehicle…" className="h-8 w-full rounded border border-navy-200 bg-white pl-7 pr-2 text-[10px] outline-none focus:border-electric-400"/></label><button type="button" onClick={()=>setPeriodMenu(v=>!v)} aria-label="Reporting period" className="flex h-8 items-center gap-1.5 rounded border border-navy-200 px-2 text-[10px] font-medium text-navy-700 hover:bg-navy-50"><CalendarDays className="size-3.5"/>{periodLabel(period,bounds)}<ChevronDown className="size-3"/></button><Button variant="outline" size="icon" aria-label="Refresh report catalogue" onClick={()=>{setPage(1);setNotice("Demo report catalogue refreshed.")}}><RefreshCw className="size-3.5"/></Button><Button variant="outline" size="sm" disabled={generated.length===0} title={generated.length?"Download the newest generated CSV":"Generate a demo report before exporting"} onClick={()=>generated[0]&&downloadCsvFile(generated[0].filename,generated[0].csv)}><Download className="size-3.5"/> Export CSV</Button><Button variant="default" size="sm" onClick={()=>activeReport?(dateError?setNotice(dateError):vehicleMode==="selected"&&selectedVehicles.length===0?setNotice("Select at least one vehicle for this report."):generateDemoReport(activeReport)):setNotice("Choose a report from the catalogue to configure it.")}><Plus className="size-3.5"/> Generate Report</Button></div>}/>
      {periodMenu&&<div className="absolute right-4 top-[92px] z-[800] w-[min(560px,calc(100vw-2rem))] rounded-md border border-navy-200 bg-white p-3 shadow-xl"><PeriodEditor period={period} bounds={bounds} fromTime={fromTime} toTime={toTime} month={month} year={year} error={dateError} onPeriod={updatePeriod} onBounds={setBounds} onTimes={(a,b)=>{setFromTime(a);setToTime(b)}} onMonth={updateMonth} onYear={updateYear} onClose={()=>setPeriodMenu(false)}/></div>}
    </div>

    <div className="flex min-h-0 flex-1">
      <aside className={cn("flex shrink-0 flex-col border-r border-navy-800 bg-navy-900 transition-[width]",navCollapsed?"w-[54px]":"w-[210px]")} aria-label="Reports navigation">
        <div className="flex h-9 items-center border-b border-white/10 px-2"><button type="button" onClick={()=>setNavCollapsed(v=>!v)} aria-label={navCollapsed?"Expand report navigation":"Collapse report navigation"} title={navCollapsed?"Expand navigation":"Collapse navigation"} className="flex size-7 items-center justify-center rounded text-navy-300 hover:bg-white/10 hover:text-white"><Menu className="size-4"/></button>{!navCollapsed&&<span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-navy-300">Report workspace</span>}</div>
        <nav className="scroll-thin min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
          <NavItem active={nav==="all"} collapsed={navCollapsed} label="All Reports" count={REPORT_CATALOG.length} icon={ListFilter} onClick={()=>{setNav("all");setActiveReport(null)}}/>
          <NavItem active={nav==="quick"} collapsed={navCollapsed} label="Quick Access" count={new Set([...favourites,...pinned,...recent]).size} icon={ClipboardList} onClick={()=>{setNav("quick");setActiveReport(null)}}/>
          <div className={cn("px-2 pb-1 pt-3 text-[9px] font-bold uppercase tracking-wide text-navy-300",navCollapsed&&"sr-only")}>Categories</div>
          {REPORT_CATEGORIES.map(c=><NavItem key={c.id} active={nav===c.id} collapsed={navCollapsed} label={c.label} count={CATEGORY_COUNTS[c.id]} icon={c.icon} onClick={()=>{setNav(c.id);setActiveReport(null)}}/>)}
          <div className={cn("my-2 border-t border-white/10",navCollapsed&&"mx-1")}/>
          <NavItem active={nav==="my-reports"} collapsed={navCollapsed} label="My Reports" icon={FolderOpen} onClick={()=>{setNav("my-reports");setActiveReport(null)}}/>
          <NavItem active={nav==="scheduled"} collapsed={navCollapsed} label="Scheduled Reports" icon={Bell} onClick={()=>{setNav("scheduled");setActiveReport(null)}}/>
          <NavItem active={nav==="favourites"} collapsed={navCollapsed} label="Favourites" count={favourites.length} icon={Heart} onClick={()=>{setNav("favourites");setActiveReport(null)}}/>
          <NavItem active={nav==="frequent"} collapsed={navCollapsed} label="Frequently Used" count={pinned.length} icon={Pin} onClick={()=>{setNav("frequent");setActiveReport(null)}}/>
          <NavItem active={nav==="recent"} collapsed={navCollapsed} label="Recently Viewed" count={recent.length} icon={History} onClick={()=>{setNav("recent");setActiveReport(null)}}/>
        </nav>
        {!navCollapsed&&<div className="border-t border-white/10 px-2.5 py-2 text-[9px] leading-4 text-navy-400"><span className="flex items-center gap-1"><Database className="size-3"/>Historical sources offline · demo CSV ready</span></div>}
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {notice&&<div role="status" className="absolute right-3 top-2 z-[900] flex max-w-[420px] items-center gap-2 rounded border border-navy-700 bg-navy-900 px-3 py-2 text-[10px] text-white shadow-lg">{notice}<button aria-label="Dismiss notice" onClick={()=>setNotice("")}><X className="size-3.5"/></button></div>}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {activeReport? <ConfigurationWorkspace report={activeReport} companies={COMPANIES} vehicles={configVehicles} allVehicles={vehicles} company={company} onCompany={v=>{setCompany(v);setSelectedVehicles([])}} vehicleMode={vehicleMode} onVehicleMode={setVehicleMode} selectedVehicles={selectedVehicles} onSelectedVehicles={setSelectedVehicles} vehicleSearch={vehicleSearch} onVehicleSearch={setVehicleSearch} group={group} onGroup={setGroup} period={period} bounds={bounds} fromTime={fromTime} toTime={toTime} month={month} year={year} dateError={dateError} onPeriod={updateConfigPeriod} onBounds={setBounds} onTimes={(a,b)=>{setFromTime(a);setToTime(b)}} onMonth={updateMonth} onYear={updateYear} filters={extraFilters} onFilters={setExtraFilters} drivers={availableDrivers} onBack={()=>setActiveReport(null)} onGenerate={()=>generateDemoReport(activeReport)}/>
          : nav==="my-reports"||nav==="scheduled" ? <FilesWorkspace scheduled={nav==="scheduled"} tab={myTab} onTab={setMyTab} search={query} onSearch={setQuery} message={statusText} reports={generated} onReports={setGenerated}/>
          : <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1600px] space-y-3 p-3 lg:p-4">
              {nav==="all"&&<section aria-label="Report categories" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">{REPORT_CATEGORIES.map(c=>{const Icon=c.icon;const descriptions:Record<ReportCategoryId,string>={gps:"Trips, mileage & connectivity",dashcam:"Cameras, media & storage",safety:"Driver events & safety",admin:"Fleet records & operations",fuel:"Fuel use & expense",school:"School transport activity"};return <button key={c.id} type="button" onClick={()=>{setNav(c.id);setActiveReport(null)}} className="flex min-h-[78px] items-start gap-2 rounded border border-navy-200 bg-white px-2.5 py-2 text-left transition hover:border-electric-300 hover:bg-blue-50/40"><span className="flex size-7 shrink-0 items-center justify-center rounded bg-navy-50 text-electric-700"><Icon className="size-3.5"/></span><span className="min-w-0"><span className="flex items-center gap-1 text-[10px] font-semibold leading-4 text-navy-900"><span className="truncate">{c.label}</span><span className="text-[9px] font-normal text-navy-400">{CATEGORY_COUNTS[c.id]}</span></span><span className="mt-0.5 block text-[9px] leading-3 text-navy-500">{descriptions[c.id]}</span></span></button>})}</section>}
              <div className="flex items-center gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-4 text-amber-900"><AlertCircle className="size-4 shrink-0"/><span><strong>Demo data notice.</strong> Generated CSVs use the shared simulated fleet snapshot for demonstration; this is not historical source data.</span></div>
              <div className="flex flex-wrap items-end gap-2 rounded-md border border-navy-200 bg-white p-2.5">
                <FilterField label="Report type" value={reportType} onChange={v=>setReportType(v as ReportType|"all")}><option value="all">All types</option>{REPORT_TYPE_OPTIONS.map(t=><option key={t}>{t}</option>)}</FilterField>
                <FilterField label="Vehicle" value={vehicleFilter} onChange={setVehicleFilter}><option value="all">All vehicles</option>{vehicles.map(v=><option key={v.plate} value={v.plate}>{v.plate} · {v.company}</option>)}</FilterField>
                <FilterField label="Status" value={statusFilter} onChange={setStatusFilter}><option value="all">All statuses</option><option>{STATUS}</option></FilterField>
                <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8"><Filter className="size-3.5"/> Clear</Button>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-navy-500"><ClipboardList className="size-3.5 text-electric-600"/><span className="font-semibold text-navy-800">{navTitle(nav)}</span><span>· {filtered.length} reports</span><span className="ml-auto hidden md:inline">Select a report to configure scope and reporting period.</span></div>
              <section className="overflow-hidden rounded-md border border-navy-200 bg-white">
                <div className="flex items-center gap-2 border-b border-navy-200 bg-navy-50/70 px-3 py-2"><span className="mr-auto text-[11px] font-semibold text-navy-800">Available Reports</span><label className="flex items-center gap-1 text-[9px] text-navy-500">Sort by <select value={sort} onChange={e=>setSort(e.target.value as typeof sort)} className="h-7 rounded border border-navy-200 bg-white px-1.5 text-[10px] text-navy-700"><option value="title">Name</option><option value="category">Category</option><option value="status">Status</option></select></label><button type="button" aria-label="Toggle sort direction" onClick={()=>setDescending(v=>!v)} className="flex size-7 items-center justify-center rounded border border-navy-200 bg-white text-navy-500">{descending?"↓":"↑"}</button></div>
                <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="border-b border-navy-200 bg-white text-[10px] font-semibold uppercase tracking-wide text-navy-500"><tr><th className="px-3 py-2.5">Report Name</th><th className="px-3 py-2.5">Category</th><th className="px-3 py-2.5">Description</th><th className="px-3 py-2.5">Last Used</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5 text-right">Actions</th></tr></thead>
                  <tbody className="divide-y divide-navy-100">{visibleRows.map(r=>{const c=REPORT_CATEGORIES.find(x=>x.id===r.category)!;const fav=favourites.includes(r.id);const pin=pinned.includes(r.id);const lastUsed=recent.indexOf(r.id);return <tr key={r.id} className="group hover:bg-blue-50/40"><td className="px-3 py-3"><div className="flex items-start gap-2"><button type="button" title={fav?"Remove favourite":"Add favourite"} aria-label={fav?`Unfavourite ${r.title}`:`Favourite ${r.title}`} aria-pressed={fav} onClick={()=>toggleList(favourites,setFavourites,r.id)} className={cn("mt-0.5 rounded p-1",fav?"text-amber-500":"text-navy-300 hover:text-amber-500")}><Star className="size-3.5" fill={fav?"currentColor":"none"}/></button><span className="min-w-0"><button type="button" onClick={()=>openConfiguration(r)} className="text-left text-[11px] font-semibold leading-4 text-navy-900 hover:text-electric-700">{r.title}</button>{(r.aliases?.length??0)>0&&<span className="mt-0.5 block text-[9px] text-navy-400">Former name: {r.aliases?.join(", ")}</span>}</span></div></td><td className="whitespace-nowrap px-3 py-3"><span className="inline-flex rounded-sm border border-navy-200 bg-navy-50 px-2 py-1 text-[10px] text-navy-700">{c.label}</span></td><td className="max-w-[420px] px-3 py-3 text-[10px] leading-4 text-navy-600" title={r.description}>{r.description}</td><td className="whitespace-nowrap px-3 py-3 text-[10px] text-navy-500">{lastUsed===0?"Just now":lastUsed>0?"Recently":"Never"}</td><td className="px-3 py-3"><StatusChip/></td><td className="px-3 py-3"><div className="flex justify-end gap-1"><button type="button" title={pin?"Unpin from Frequently Used":"Pin to Frequently Used"} aria-label={pin?`Unpin ${r.title}`:`Pin ${r.title}`} aria-pressed={pin} onClick={()=>toggleList(pinned,setPinned,r.id)} className={cn("flex size-7 items-center justify-center rounded hover:bg-navy-100",pin?"text-electric-700":"text-navy-400")}><Pin className="size-3.5" fill={pin?"currentColor":"none"}/></button><Button variant="outline" size="sm" onClick={()=>setDetailReport(r)}>Details</Button><Button variant="default" size="sm" onClick={()=>openConfiguration(r)}>Configure</Button></div></td></tr>})}
                  {visibleRows.length===0&&<tr><td colSpan={6} className="py-12 text-center"><FolderOpen className="mx-auto size-6 text-navy-300"/><p className="mt-2 text-xs font-semibold text-navy-800">No reports match these filters</p><button onClick={clearFilters} className="mt-1 text-[10px] text-electric-700">Clear filters</button></td></tr>}</tbody></table></div>
                <div className="flex items-center justify-between border-t border-navy-200 px-3 py-2 text-[9px] text-navy-500"><span>{filtered.length?`Showing ${(page-1)*PAGE_SIZE+1}–${Math.min(page*PAGE_SIZE,filtered.length)} of ${filtered.length}`:"No results"}</span><div className="flex items-center gap-1"><button aria-label="Previous page" disabled={page===1} onClick={()=>setPage(v=>Math.max(1,v-1))} className="flex size-7 items-center justify-center rounded border border-navy-200 disabled:opacity-40"><ChevronLeft className="size-3.5"/></button><span className="px-1">{page}/{totalPages}</span><button aria-label="Next page" disabled={page>=totalPages} onClick={()=>setPage(v=>Math.min(totalPages,v+1))} className="flex size-7 items-center justify-center rounded border border-navy-200 disabled:opacity-40"><ChevronRight className="size-3.5"/></button></div></div>
              </section>
              <div className="flex items-center gap-1.5 text-[9px] text-navy-400"><CircleHelp className="size-3.5"/> Demo CSV generation uses a current simulated fleet snapshot. Historical sources and scheduled delivery are not connected.</div>
            </div>
          </div>}
        </div>
      </div>
    </div>

    {detailReport&&<div className="fixed inset-0 z-[1200] flex justify-end bg-navy-950/35" onMouseDown={e=>{if(e.target===e.currentTarget)setDetailReport(null)}}><aside role="dialog" aria-modal="true" aria-label={`${detailReport.title} details`} className="flex h-full w-full max-w-[420px] flex-col border-l border-navy-200 bg-white shadow-xl"><div className="flex items-start gap-2 border-b border-navy-200 p-3"><div className="flex-1"><p className="text-[9px] font-bold uppercase text-electric-700">{REPORT_CATEGORIES.find(c=>c.id===detailReport.category)?.label}</p><h2 className="mt-1 text-sm font-semibold text-navy-900">{detailReport.title}</h2></div><button aria-label="Close details" onClick={()=>setDetailReport(null)}><X className="size-4"/></button></div><div className="space-y-3 p-3 text-[10px]"><p className="text-navy-600">{detailReport.description}</p><StatusChip/><p className="rounded border border-amber-200 bg-amber-50 p-2 text-amber-900">Demo generation uses a current simulated fleet snapshot only. No historical results or connected-source data are available for this report.</p><Button variant="default" size="sm" onClick={()=>openConfiguration(detailReport)}>Configure report</Button></div></aside></div>}
  </div>;
}

function ConfigurationWorkspace({report,companies,vehicles,allVehicles,company,onCompany,vehicleMode,onVehicleMode,selectedVehicles,onSelectedVehicles,vehicleSearch,onVehicleSearch,group,onGroup,period,bounds,fromTime,toTime,month,year,dateError,onPeriod,onBounds,onTimes,onMonth,onYear,filters,onFilters,drivers,onBack,onGenerate}: {report:ReportCatalogItem;companies:readonly string[];vehicles:ReturnType<typeof useFleet>['vehicles'];allVehicles:ReturnType<typeof useFleet>['vehicles'];company:string;onCompany:(v:string)=>void;vehicleMode:"all"|"selected";onVehicleMode:(v:"all"|"selected")=>void;selectedVehicles:string[];onSelectedVehicles:(v:string[])=>void;vehicleSearch:string;onVehicleSearch:(v:string)=>void;group:string;onGroup:(v:string)=>void;period:Period;bounds:DateBounds;fromTime:string;toTime:string;month:string;year:number;dateError:string;onPeriod:(v:Period)=>void;onBounds:(v:DateBounds)=>void;onTimes:(a:string,b:string)=>void;onMonth:(v:string)=>void;onYear:(v:number,p?:Period)=>void;filters:Record<string,string>;onFilters:(v:Record<string,string>)=>void;drivers:string[];onBack:()=>void;onGenerate:()=>void}){
  const cat=REPORT_CATEGORIES.find(c=>c.id===report.category)!;
  const channels=[...new Set(allVehicles.flatMap(v=>v.cameras??[]))];
  const invalidScope=vehicleMode==="selected"&&selectedVehicles.length===0;
  const showDriver=report.category==="gps"||report.category==="safety";
  const showDevice=report.category==="dashcam"||report.category==="admin";
  const showAlarm=report.type==="Events";
  const showGeofence=report.id==="geofence";
  const canGenerate=!dateError&&(!vehicleMode||vehicleMode==="all"||selectedVehicles.length>0);
  return <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
    <div className="mx-auto w-full max-w-[1250px] space-y-3 p-3 lg:p-5">
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-[10px] font-medium text-electric-700 hover:text-electric-900"><ChevronLeft className="size-3.5"/>Back to report library</button>
      <div className="flex flex-wrap items-start gap-3 rounded-md border border-navy-200 bg-white p-3"><div className="flex size-9 items-center justify-center rounded bg-blue-50 text-electric-700"><Settings2 className="size-4"/></div><div className="min-w-0 flex-1"><div className="text-[9px] font-bold uppercase tracking-wide text-electric-700">{cat.label} · {report.type}</div><h2 className="mt-0.5 text-sm font-semibold text-navy-900">Configure {report.title}</h2><p className="mt-0.5 max-w-3xl text-[10px] text-navy-500">{report.description}</p></div><StatusChip/></div>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <section className="rounded-md border border-navy-200 bg-white"><SectionTitle icon={<Truck className="size-3.5"/>} title="Reporting scope" step="01"/><div className="grid gap-3 p-3 md:grid-cols-2">
            <label className="space-y-1"><FieldLabel>Company</FieldLabel><Select aria-label="Report company" value={company} onChange={e=>onCompany(e.target.value)}><option value="all">All companies</option>{companies.map(c=><option key={c} value={c}>{c}</option>)}</Select></label>
            <label className="space-y-1"><FieldLabel>Vehicle group</FieldLabel><Select aria-label="Vehicle group" value={group} onChange={e=>onGroup(e.target.value)}><option value="none">No group selected</option><option value="unconfigured" disabled>No vehicle groups configured</option></Select></label>
            <div className="space-y-1 md:col-span-2"><FieldLabel>Vehicle selection</FieldLabel><div className="flex flex-wrap gap-1.5"><button type="button" aria-pressed={vehicleMode==="all"} onClick={()=>onVehicleMode("all")} className={cn("h-7 rounded border px-2.5 text-[10px]",vehicleMode==="all"?"border-electric-400 bg-electric-50 font-semibold text-electric-800":"border-navy-200 text-navy-600")}>All Vehicles ({vehicles.length})</button><button type="button" aria-pressed={vehicleMode==="selected"} onClick={()=>onVehicleMode("selected")} className={cn("h-7 rounded border px-2.5 text-[10px]",vehicleMode==="selected"?"border-electric-400 bg-electric-50 font-semibold text-electric-800":"border-navy-200 text-navy-600")}>Choose vehicles{selectedVehicles.length?` (${selectedVehicles.length})`:""}</button><span className="ml-auto self-center text-[9px] text-navy-400">{vehicleMode==="all"?"Current fleet scope":"Select one or more vehicles"}</span></div></div>
            {vehicleMode==="selected"&&<div className="space-y-2 md:col-span-2"><label className="relative block"><Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-navy-400"/><input value={vehicleSearch} onChange={e=>onVehicleSearch(e.target.value)} aria-label="Search selectable vehicles" placeholder="Search registration, company or device ID" className="h-8 w-full rounded border border-navy-200 pl-8 pr-2 text-[10px]"/></label><div className="max-h-48 overflow-y-auto rounded border border-navy-200"><label className="flex items-center gap-2 border-b border-navy-100 px-2 py-1.5 text-[10px] font-semibold text-navy-700"><input type="checkbox" checked={vehicles.length>0&&vehicles.every(v=>selectedVehicles.includes(v.plate))} onChange={e=>onSelectedVehicles(e.target.checked?Array.from(new Set([...selectedVehicles,...vehicles.map(v=>v.plate)])):selectedVehicles.filter(p=>!vehicles.some(v=>v.plate===p)))} className="accent-electric-600"/>Select all in current company</label>{vehicles.map(v=><label key={v.plate} className="flex cursor-pointer items-center gap-2 border-b border-navy-50 px-2 py-1.5 text-[10px] hover:bg-navy-50"><input type="checkbox" checked={selectedVehicles.includes(v.plate)} onChange={e=>onSelectedVehicles(e.target.checked?[...selectedVehicles,v.plate]:selectedVehicles.filter(p=>p!==v.plate))} className="accent-electric-600"/><span className="w-28 font-semibold text-navy-800">{v.plate}</span><span className="min-w-0 flex-1 truncate text-navy-500">{v.company}</span><span className="font-mono text-[9px] text-navy-400">{v.deviceNo}</span></label>)}{vehicles.length===0&&<div className="p-3 text-[10px] text-navy-500">No vehicles match this company/search.</div>}</div></div>}
          </div></section>

          <section className="rounded-md border border-navy-200 bg-white"><SectionTitle icon={<CalendarDays className="size-3.5"/>} title="Reporting period" step="02"/><div className="p-3"><PeriodEditor period={period} bounds={bounds} fromTime={fromTime} toTime={toTime} month={month} year={year} error={dateError} onPeriod={onPeriod} onBounds={onBounds} onTimes={onTimes} onMonth={onMonth} onYear={onYear}/><div className="mt-3 rounded bg-navy-50 px-2.5 py-2 text-[9px] text-navy-600"><Clock3 className="mr-1 inline size-3"/>Selected range: <strong>{fullPeriod(bounds,fromTime,toTime)}</strong></div></div></section>

          <section className="rounded-md border border-navy-200 bg-white"><SectionTitle icon={<Filter className="size-3.5"/>} title="Report-specific filters" step="03"/><div className="grid gap-3 p-3 sm:grid-cols-2">
            {showDriver&&<label className="space-y-1"><FieldLabel>Driver</FieldLabel><Select aria-label="Driver filter" value={filters.driver} onChange={e=>onFilters({...filters,driver:e.target.value})}><option value="all">All drivers</option>{drivers.map(d=><option key={d} value={`driver:${d}`}>{d}</option>)}</Select></label>}
            {showDevice&&<label className="space-y-1"><FieldLabel>Device</FieldLabel><Select aria-label="Device filter" value={filters.device} onChange={e=>onFilters({...filters,device:e.target.value})}><option value="all">All devices</option>{allVehicles.filter(v=>company==="all"||v.company===company).map(v=><option key={v.plate} value={`device:${v.deviceNo}`}>{v.deviceNo} · {v.plate}</option>)}</Select></label>}
            {report.category==="gps"&&<label className="space-y-1"><FieldLabel>Vehicle status</FieldLabel><Select aria-label="Vehicle status filter" value={filters.status} onChange={e=>onFilters({...filters,status:e.target.value})}><option value="all">All statuses</option>{["online","driving","parked","offline"].map(s=><option key={s} value={`status:${s}`}>{s[0].toUpperCase()+s.slice(1)}</option>)}</Select></label>}
            {showAlarm&&<label className="space-y-1"><FieldLabel>Event / alarm type</FieldLabel><Select aria-label="Alarm type filter" value={filters.alarm} onChange={e=>onFilters({...filters,alarm:e.target.value})}><option value="all">All event types</option>{[...new Set(ALARM_EVENTS.map(e=>e.type))].map(t=><option key={t} value={`alarm:${t}`}>{t}</option>)}</Select></label>}
            {showGeofence&&<label className="space-y-1"><FieldLabel>Geofence</FieldLabel><Select aria-label="Geofence filter" value={filters.geofence} onChange={e=>onFilters({...filters,geofence:e.target.value})}><option value="all">All geofences</option>{GEOFENCES.map(g=><option key={g.name} value={`geofence:${g.name}`}>{g.name}</option>)}</Select></label>}
            {report.category==="dashcam"&&<label className="space-y-1"><FieldLabel>Camera channel</FieldLabel><Select aria-label="Camera channel filter" value={filters.channel} onChange={e=>onFilters({...filters,channel:e.target.value})}><option value="all">All configured channels</option>{channels.map(c=><option key={c} value={`channel:${c}`}>{c}</option>)}</Select></label>}
            {!showDriver&&!showDevice&&!showAlarm&&!showGeofence&&report.category!=="gps"&&report.category!=="dashcam"&&<div className="flex items-center gap-2 text-[10px] text-navy-500"><CircleHelp className="size-3.5"/>No additional filters apply to this report.</div>}
          </div></section>
        </div>

        <aside className="space-y-3"><section className="rounded-md border border-amber-200 bg-amber-50 p-3"><div className="flex items-center gap-2 text-[11px] font-semibold text-amber-900"><AlertCircle className="size-4"/>Demo generation enabled</div><p className="mt-1 text-[10px] leading-4 text-amber-900">A local CSV using the shared simulated fleet records will be generated and saved in My Reports. No request is sent to a server.</p></section><section className="rounded-md border border-navy-200 bg-white"><SectionTitle icon={<Download className="size-3.5"/>} title="Export format"/><div className="space-y-1.5 p-3"><FormatRow icon={<Download className="size-3.5"/>} name="CSV · available"/><p className="pt-1 text-[9px] text-navy-400">Local file export from simulated fleet data.</p></div></section><section className="rounded-md border border-navy-200 bg-white p-3"><div className="text-[9px] font-bold uppercase tracking-wide text-navy-500">Configuration summary</div><dl className="mt-2 space-y-1.5 text-[10px]"><Summary label="Company" value={company==="all"?"All companies":company}/><Summary label="Vehicle scope" value={vehicleMode==="all"?`All vehicles (${vehicles.length})`:`${selectedVehicles.length} selected`}/><Summary label="Period" value={`${humanDate(bounds.start)} – ${humanDate(bounds.end)}`}/><Summary label="Status" value={STATUS}/></dl></section><div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={onBack}>Cancel</Button><Button variant="default" className="flex-1" disabled={!canGenerate||invalidScope||!!dateError} title="Generate a local simulated report" onClick={onGenerate}><Download className="size-3.5"/>Generate demo CSV</Button></div><p className="text-center text-[9px] text-navy-400">Local demo file only · no server connection</p></aside>
      </div>
    </div>
  </div>;
}

function PeriodEditor({period,bounds,fromTime,toTime,month,year,error,onPeriod,onBounds,onTimes,onMonth,onYear,onClose}:{period:Period;bounds:DateBounds;fromTime:string;toTime:string;month:string;year:number;error:string;onPeriod:(p:Period)=>void;onBounds:(b:DateBounds)=>void;onTimes:(a:string,b:string)=>void;onMonth:(v:string)=>void;onYear:(v:number,p?:Period)=>void;onClose?:()=>void}){
  const custom=period==="custom"||period==="date";
  return <div className="space-y-2.5"><div className="grid grid-cols-2 gap-1 sm:grid-cols-4">{PERIODS.map(p=><button key={p.id} type="button" aria-pressed={period===p.id} onClick={()=>onPeriod(p.id)} className={cn("min-h-7 rounded border px-2 text-left text-[9px]",period===p.id?"border-electric-400 bg-electric-50 font-semibold text-electric-800":"border-navy-200 text-navy-700 hover:bg-navy-50")}>{p.label}</button>)}</div>
    {period==="month"&&<label className="block max-w-xs space-y-1 text-[9px] font-semibold text-navy-600">Month and year<input type="month" value={month} onChange={e=>onMonth(e.target.value)} aria-label="Report month and year" className="h-8 w-full rounded border border-navy-200 px-2 text-xs"/></label>}
    {period==="year"&&<label className="block max-w-xs space-y-1 text-[9px] font-semibold text-navy-600">Calendar year<select value={year} onChange={e=>onYear(Number(e.target.value),"year")} aria-label="Report year" className="h-8 w-full rounded border border-navy-200 bg-white px-2 text-xs">{Array.from({length:21},(_,i)=>new Date().getFullYear()-10+i).map(y=><option key={y}>{y}</option>)}</select></label>}
    {custom&&<div className="grid gap-2 sm:grid-cols-2">{period==="date"?<label className="space-y-1 text-[9px] font-semibold text-navy-600">Specific date<input type="date" value={bounds.start} onChange={e=>onBounds({start:e.target.value,end:e.target.value})} aria-label="Specific report date" className="h-8 w-full rounded border border-navy-200 px-2 text-xs"/></label>:<><label className="space-y-1 text-[9px] font-semibold text-navy-600">Start date<input type="date" value={bounds.start} onChange={e=>onBounds({...bounds,start:e.target.value})} aria-label="Report start date" className="h-8 w-full rounded border border-navy-200 px-2 text-xs"/></label><label className="space-y-1 text-[9px] font-semibold text-navy-600">End date<input type="date" value={bounds.end} onChange={e=>onBounds({...bounds,end:e.target.value})} aria-label="Report end date" className="h-8 w-full rounded border border-navy-200 px-2 text-xs"/></label></>}</div>}
    {(custom||period==="month"||period==="year")&&<div className="grid max-w-md grid-cols-2 gap-2"><label className="space-y-1 text-[9px] font-semibold text-navy-600">Start time<input type="time" value={fromTime} onChange={e=>onTimes(e.target.value,toTime)} aria-label="Report start time" className="h-8 w-full rounded border border-navy-200 px-2 text-xs"/></label><label className="space-y-1 text-[9px] font-semibold text-navy-600">End time<input type="time" value={toTime} onChange={e=>onTimes(fromTime,e.target.value)} aria-label="Report end time" className="h-8 w-full rounded border border-navy-200 px-2 text-xs"/></label></div>}
    <div className="flex items-center justify-between border-t border-navy-100 pt-2"><span className="text-[9px] text-navy-500">{fullPeriod(bounds,fromTime,toTime)}</span>{onClose&&<Button variant="outline" size="xs" onClick={onClose}>Apply period</Button>}</div>{error&&<p role="alert" className="text-[10px] text-red-700">{error}</p>}</div>;
}
function NavItem({active,collapsed,label,count,icon:Icon,onClick}:{active:boolean;collapsed:boolean;label:string;count?:number;icon:typeof ListFilter;onClick:()=>void}){return <button type="button" aria-current={active?"page":undefined} aria-label={collapsed?label:undefined} title={collapsed?label:undefined} onClick={onClick} className={cn("flex h-8 w-full items-center gap-2 rounded px-2 text-left text-[10px] transition-colors",active?"bg-electric-500/20 font-semibold text-white ring-1 ring-inset ring-electric-400/20":"text-navy-200 hover:bg-white/10 hover:text-white",collapsed&&"justify-center px-0")}><Icon className="size-3.5 shrink-0"/>{!collapsed&&<><span className="min-w-0 flex-1 truncate">{label}</span>{count!==undefined&&<span className="rounded bg-white/10 px-1 text-[9px] tabular-nums text-navy-200">{count}</span>}</>}</button>}
function FilterField({label,value,onChange,children}:{label:string;value:string;onChange:(v:string)=>void;children:ReactNode}){return <label className="space-y-1"><span className="block text-[8px] font-bold uppercase tracking-wide text-navy-500">{label}</span><Select value={value} onChange={e=>onChange(e.target.value)} className="h-8 min-w-[125px] text-[10px]">{children}</Select></label>}
function SectionTitle({icon,title,step}:{icon:ReactNode;title:string;step?:string}){return <div className="flex items-center gap-2 border-b border-navy-100 px-3 py-2"><span className="text-electric-600">{icon}</span><h3 className="text-[10px] font-semibold text-navy-800">{title}</h3>{step&&<span className="ml-auto text-[9px] tabular-nums text-navy-300">{step}</span>}</div>}
function FieldLabel({children}:{children:ReactNode}){return <span className="block text-[9px] font-semibold uppercase tracking-wide text-navy-500">{children}</span>}
function StatusChip(){return <span className="inline-flex w-fit items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[9px] font-semibold text-amber-800"><span className="size-1.5 rounded-full bg-amber-500"/>{STATUS}</span>}
function FormatRow({icon,name}:{icon:ReactNode;name:string}){return <div className="flex items-center gap-2 rounded border border-emerald-100 bg-emerald-50 px-2 py-1.5 text-[9px] text-emerald-800"><span>{icon}</span>{name}<span className="ml-auto font-semibold">Ready</span></div>}
function Summary({label,value}:{label:string;value:string}){return <div className="flex gap-2"><dt className="w-20 shrink-0 text-navy-400">{label}</dt><dd className="min-w-0 flex-1 truncate text-right font-medium text-navy-700">{value}</dd></div>}
function periodLabel(p:Period,b:DateBounds){const label=PERIODS.find(x=>x.id===p)?.label??"Custom period";return ["custom","date","month","year"].includes(p)?`${humanDate(b.start)} – ${humanDate(b.end)}`:label;}
function navTitle(n:NavView){if(n==="all")return"All Reports";if(n==="quick")return"Quick Access";if(n==="my-reports")return"My Reports";if(n==="scheduled")return"Scheduled Reports";if(n==="favourites")return"Favourites";if(n==="frequent")return"Frequently Used";if(n==="recent")return"Recently Viewed";return REPORT_CATEGORIES.find(c=>c.id===n)?.label??"All Reports";}
function FilesWorkspace({scheduled,tab,onTab,search,onSearch,message,reports,onReports}:{scheduled:boolean;tab:MyFileTab;onTab:(v:MyFileTab)=>void;search:string;onSearch:(v:string)=>void;message:string;reports:GeneratedReport[];onReports:(v:GeneratedReport[])=>void}){
  const visible=reports.filter(r=>{
    const [start,end]=r.period.split(" – ");const days=Math.max(1,Math.floor((Date.parse(end)-Date.parse(start))/86400000)+1);
    const tabMatch=tab==="All Files"||(tab==="Archived"?!!r.archived:!r.archived&&((tab==="Daily"&&days===1)||(tab==="Weekly"&&days>1&&days<=7)||(tab==="Monthly"&&days>7&&days<=31)||(tab==="Custom"&&days>31)));
    return tabMatch&&(!search||`${r.title} ${r.category} ${r.filename}`.toLowerCase().includes(search.toLowerCase()));
  });
  const download=(r:GeneratedReport)=>downloadCsvFile(r.filename,r.csv);
  return <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3 lg:p-5"><div className="mx-auto max-w-[1250px] space-y-3"><div className="rounded-md border border-navy-200 bg-white p-3"><div className="flex items-start gap-2"><div className="flex size-8 items-center justify-center rounded bg-navy-50 text-navy-600">{scheduled?<Bell className="size-4"/>:<FolderOpen className="size-4"/>}</div><div><h2 className="text-sm font-semibold text-navy-900">{scheduled?"Scheduled Reports":"My Reports"}</h2><p className="mt-0.5 text-[10px] text-navy-500">{scheduled?"Schedules are not persisted or delivered in this demo.":"Locally generated CSV reports, stored in this browser."}</p></div><span className="ml-auto rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[9px] font-semibold text-amber-800">{scheduled?"Demo limitation":"Local demo files"}</span></div></div>{scheduled?<div className="rounded border border-amber-200 bg-amber-50 p-3 text-[10px] text-amber-900"><AlertCircle className="mr-1 inline size-3.5"/>{message} Scheduling is intentionally not connected.</div>:<><div className="flex flex-wrap items-center gap-1 border-b border-navy-200" role="tablist" aria-label="My report file categories">{FILE_TABS.map(t=><button key={t} role="tab" aria-selected={tab===t} onClick={()=>onTab(t)} className={cn("h-8 border-b-2 px-2 text-[9px]",tab===t?"border-electric-500 font-semibold text-electric-700":"border-transparent text-navy-500")}>{t}</button>)}<label className="relative ml-auto"><Search className="absolute left-2 top-1/2 size-3 -translate-y-1/2 text-navy-400"/><input value={search} onChange={e=>onSearch(e.target.value)} placeholder="Search report files" aria-label="Search generated report files" className="h-7 w-48 rounded border border-navy-200 pl-7 pr-2 text-[9px]"/></label></div><div className="overflow-x-auto rounded border border-navy-200 bg-white"><table className="w-full min-w-[980px] text-left text-[10px]"><thead className="bg-navy-50 uppercase tracking-wide text-navy-500"><tr>{["Report Name","Scope","Reporting Period","Generated","Format","Status","Actions"].map(x=><th key={x} className="px-2 py-2">{x}</th>)}</tr></thead><tbody>{visible.map(r=><tr key={r.id} className="border-t border-navy-100"><td className="px-3 py-3 font-semibold">{r.title}<div className="font-mono text-[9px] font-normal text-navy-400">{r.filename}</div><div className="mt-1 text-[9px] font-normal text-navy-500">{r.category}</div></td><td className="px-3 py-3 text-navy-600">{r.scope??"Scope unavailable (legacy file)"}</td><td className="whitespace-nowrap px-3 py-3">{r.period}</td><td className="whitespace-nowrap px-3 py-3">{new Date(r.createdAt).toLocaleString()}</td><td className="px-3 py-3">CSV</td><td className="px-3 py-3">{r.archived?"Archived":"Ready · local"}</td><td className="px-3 py-3"><div className="flex gap-1"><Button size="sm" variant="outline" onClick={()=>download(r)}><Download className="size-3"/>Download</Button><Button size="sm" variant="ghost" onClick={()=>onReports(reports.map(x=>x.id===r.id?{...x,archived:!x.archived}:x))} aria-label={`${r.archived?"Restore":"Archive"} ${r.title}`}><Archive className="size-3"/></Button><Button size="sm" variant="ghost" onClick={()=>onReports(reports.filter(x=>x.id!==r.id))} aria-label={`Delete ${r.title}`}><X className="size-3"/></Button></div></td></tr>)}{visible.length===0&&<tr><td colSpan={7} className="py-14 text-center"><Archive className="mx-auto size-6 text-navy-300"/><p className="mt-2 text-[10px] font-semibold text-navy-700">{search?"No matching reports":reports.length===0?"No generated files yet":`No reports in ${tab.toLowerCase()}`}</p><p className="mt-1 text-[9px] text-navy-500">Configure a report and select Generate demo CSV to create a local file.</p></td></tr>}</tbody></table></div></>}</div></div>
}
