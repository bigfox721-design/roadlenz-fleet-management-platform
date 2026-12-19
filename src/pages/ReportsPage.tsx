import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { jsPDF } from "jspdf";
import { Activity, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Eye, FileBarChart2, FileSpreadsheet, Filter, MapPin, Plus, RefreshCw, Search, Shield, Star, Truck, X, Pencil, Trash2 } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { ALARM_EVENTS, REPORTS as LEGACY_REPORTS } from "@/data/fleetData";
import { SIM_NOW_MS } from "@/data/vehicles";
import { tripRows, overviewFacts } from "@/data/vehicleDetails";
import { DEMO_REPORT_RECORDS, DEMO_REPORT_VEHICLES } from "@/data/reportDemo";
import { STATUS_META } from "@/lib/status";
import { fmtDateTime, fmtDec } from "@/lib/format";
import type { Vehicle } from "@/types/fleet";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/button";

const CATEGORIES = [
  { id: "gps", name: "GPS & Trips", icon: MapPin },
  { id: "dashcam", name: "Dashcam & MDVR", icon: FileBarChart2 },
  { id: "safety", name: "AI & Safety", icon: Shield },
  { id: "fuel", name: "Fuel Monitoring", icon: Activity },
  { id: "school", name: "School Bus", icon: Truck },
  { id: "admin", name: "Administration & System", icon: FileSpreadsheet },
] as const;
type CategoryId = typeof CATEGORIES[number]["id"];
type TabId = "all" | "mine" | "scheduled" | "favourites";
type Report = { id: string; name: string; category: CategoryId; description: string; basis: "vehicle" | "trip" | "alarm" | "utilisation" | "snapshot"; scheduled?: boolean };

const REQUESTED: Report[] = [
  ["trip-summary", "Trip Summary", "gps", "Movement segments derived from ordered GPS data.", "trip"],
  ["gps-distance", "GPS Distance Report", "gps", "Period distance calculated from accepted GPS data.", "vehicle"],
  ["ignition-idle", "Ignition Idle Report", "gps", "Sample ignition-on idle events for frontend testing.", "snapshot"],
  ["stop-report", "Stop Report", "gps", "Sample stop arrivals, departures and durations.", "snapshot"],
  ["daily-activity", "Daily Vehicle Activity", "gps", "Company-local daily totals from observed GPS.", "vehicle"],
  ["gps-gaps", "GPS Observation Gaps", "gps", "Sample GPS observation-gap records for UI testing.", "snapshot"],
  ["online-sessions", "Online & Offline Session Detail", "gps", "Sample connectivity sessions and durations.", "snapshot"],
  ["online-rate", "Fleet Online Rate", "gps", "Current fleet connectivity snapshot.", "vehicle"],
  ["duty-compliance", "Duty Online Compliance", "gps", "Sample duty-window compliance records.", "snapshot"],
  ["geofence", "Geofence Entry & Exit", "gps", "Sample geofence entry and exit events.", "snapshot"],
  ["overspeed", "Overspeed Report", "gps", "Speed readings above the configured threshold.", "vehicle"],
  ["harsh-braking", "Harsh Braking Report", "gps", "Safety events from the available alarm feed.", "alarm"],
  ["gps-alarm", "GPS Alarm Report", "gps", "GPS and vehicle alarms in the selected window.", "alarm"],
  ["media-files", "Media Files Report", "dashcam", "Camera channels and recording availability.", "vehicle"],
  ["camera-status", "Camera & Channel Status", "dashcam", "Installed camera channels on selected vehicles.", "vehicle"],
  ["camera-inspection", "Camera & Channel Inspection History", "dashcam", "Sample camera inspection records for frontend testing.", "snapshot"],
  ["safety-history", "Safety Risk History", "safety", "Available vehicle safety events by vehicle.", "alarm"],
  ["risk-portrait", "Risk Portraits", "safety", "Risk indicators from current vehicle and event data.", "snapshot"],
  ["tpms", "TPMS Safety Report", "safety", "Sample TPMS readings for UI testing only.", "snapshot"],
  ["blind-spot", "Blind Spot Safety Report", "safety", "Sample blind-spot events for UI testing only.", "snapshot"],
  ["fuel-ledger", "Fuel Expense Ledger", "fuel", "Sample fuel quantity, expense and refuelling records.", "snapshot"],
  ["school-summary", "School Route Summary", "school", "Sample school route totals for frontend testing.", "snapshot"],
  ["attendance", "Student Attendance Events", "school", "Sample student attendance events for UI testing.", "snapshot"],
  ["school-exceptions", "School Route Exceptions", "school", "Sample school-route exceptions for UI testing.", "snapshot"],
  ["vehicle-inventory", "Vehicle Inventory", "admin", "Registered fleet vehicle and device details.", "vehicle"],
  ["device-inspection", "Device Inspection History", "admin", "Sample device inspection history for frontend testing.", "snapshot"],
  ["device-monitoring", "3-Day Device Monitoring", "admin", "Sample three-day device monitoring records.", "snapshot"],
  ["maintenance-register", "Maintenance Register", "admin", "Sample maintenance task and due-date records.", "snapshot"],
  ["user-action-log", "User Action Log", "admin", "Sample user action records for UI testing.", "snapshot"],
  ["subscription-revenue", "Subscription Revenue Summary", "admin", "Sample subscription revenue records for UI testing.", "snapshot"],
  ["subscription-register", "Subscription Register", "admin", "Sample subscription register entries for UI testing.", "snapshot"],
  ["route-deviation", "Route Deviation Events", "gps", "Sample planned-route deviations with locations and event times.", "snapshot"],
  ["driver-shift-summary", "Driver Shift Summary", "gps", "Sample shift duration, driving time and distance by vehicle.", "snapshot"],
  ["recording-availability", "Recording Availability", "dashcam", "Sample camera recording availability by channel and vehicle.", "snapshot"],
  ["driver-behaviour", "Driver Behaviour Scorecard", "safety", "Sample driver behaviour scores and coaching indicators.", "snapshot"],
  ["maintenance-due", "Preventive Maintenance Due", "admin", "Sample upcoming preventive maintenance due dates.", "snapshot"],
  ["fleet-utilisation", "Fleet Utilisation Summary", "admin", "Sample utilisation rates and assigned vehicle hours.", "snapshot"],
].map(([id, name, category, description, basis]) => ({ id, name, category, description, basis })) as Report[];

const LEGACY: Report[] = LEGACY_REPORTS.map((r) => ({
  id: `legacy-${r.id}`, name: r.title, category: "gps", description: r.description,
  basis: r.id === "trip" ? "trip" : r.id === "alarm" ? "alarm" : r.id === "utilisation" ? "utilisation" : "vehicle",
}));
const PRIORITY_REPORTS=["trip-summary","gps-distance","ignition-idle","stop-report","daily-activity","gps-gaps","overspeed","harsh-braking","media-files","camera-status","safety-history","fuel-ledger"];
const CATALOG = [...REQUESTED, ...LEGACY].sort((a,b)=>{
  const order=(r:Report)=>{const prioritized=PRIORITY_REPORTS.indexOf(r.id);return prioritized>=0?prioritized:PRIORITY_REPORTS.length+Math.max(0,REQUESTED.indexOf(r));};
  return order(a)-order(b);
});
type RowSet = { headers: string[]; rows: string[][] };
interface Generated { id: string; reportId: string; reportName: string; created: string; scope: string; rows: number; format: string; status: "Processing" | "Ready" | "Failed"; failure?: string; }
interface ReportSchedule { reportId: string; cadence: string; scope: string; }

function dateInput(d: Date) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function rangeDates(period: string) {
  const end = new Date(SIM_NOW_MS);
  const endMs = end.getTime();
  const days = period === "Today" ? 1 : period === "Yesterday" ? 1 : period === "Last 7 Days" ? 7 : 30;
  const from = new Date(endMs - (days - 1) * 86_400_000);
  if (period === "Yesterday") { from.setDate(from.getDate() - 1); end.setDate(end.getDate() - 1); }
  return [dateInput(from), dateInput(end)] as const;
}
function reportRows(report: Report, vehicles: Vehicle[], start: string, end: string, threshold: number, startTime="00:00", endTime="23:59", selectedPlates: string[]=[]): RowSet {
  const periodStart = new Date(`${start}T00:00:00`).getTime();
  const periodEnd = new Date(`${end}T23:59:59`).getTime();
  const demoReportExists=DEMO_REPORT_RECORDS.some(r=>r.reportId===report.id);
  const demoRecords=DEMO_REPORT_RECORDS.filter(r=>r.reportId===report.id&&(selectedPlates.length===0||selectedPlates.includes(r.plate))&&r.date>=start&&r.date<=end);
  const timeInRange=(value:string)=>value>=startTime&&value<=endTime;
  let filteredDemoRecords=report.basis==="trip"?demoRecords.filter(r=>timeInRange(r.fields["Start Time"]??"00:00")):demoRecords;
  if(report.id==="overspeed") filteredDemoRecords=filteredDemoRecords.filter(r=>Number.parseFloat(r.fields.Speed??"0")>threshold);
  if(demoReportExists){
    const fields=Object.keys(filteredDemoRecords[0]?.fields??DEMO_REPORT_RECORDS.find(r=>r.reportId===report.id)?.fields??{});
    const headers=["Vehicle Registration","Company","Report Date",...fields];
    const rows=filteredDemoRecords.map(r=>{const vehicle=DEMO_REPORT_VEHICLES.find(v=>v.plate===r.plate)!;return [r.plate,vehicle.company,r.date,...fields.map(k=>r.fields[k]??"—")];});
    return {headers,rows};
  }
  const inWindow = (v: Vehicle) => { const t = new Date(v.gpsTime).getTime(); return Number.isNaN(periodStart) || (t >= periodStart && t <= periodEnd); };
  const list = vehicles.filter(inWindow);
  if (report.basis === "trip") {
    const demoDayInRange = SIM_NOW_MS >= periodStart && SIM_NOW_MS <= periodEnd;
    const tripMs=(value:string)=>{const d=new Date(SIM_NOW_MS);const [h,m]=value.split(":").map(Number);d.setHours(h,m,0,0);return d.getTime();};
    const fromTime=tripMs(startTime),toTime=tripMs(endTime);
    return { headers: ["Trip ID", "Vehicle No.", "Company", "Report Period", "Start", "End", "From", "To", "Distance", "Duration"], rows: demoDayInRange&&fromTime<=toTime ? list.flatMap(v => tripRows(v).filter(t=>{const a=tripMs(t.start),b=tripMs(t.end);return a>=fromTime&&b<=toTime;}).map(t => [t.id,v.plate,v.company,`${start} – ${end}`,t.start,t.end,t.from,t.to,`${t.distanceKm} km`,t.duration])) : [] };
  }
  if (report.basis === "alarm") {
    const events = ALARM_EVENTS.filter(a => list.some(v => v.plate === a.plate) && new Date(a.time).getTime() >= periodStart && new Date(a.time).getTime() <= periodEnd);
    return { headers: ["Vehicle No.","Company","Report Period","Event","Location","Priority","Event Time"], rows: events.map(a => { const v=list.find(x=>x.plate===a.plate)!; return [v.plate,v.company,`${start} – ${end}`,a.type,a.location,a.priority,fmtDateTime(a.time)]; }) };
  }
  if (report.basis === "utilisation") return { headers:["Vehicle No.","Company","Status","Speed","Ignition","Odometer"], rows:list.map(v=>[v.plate,v.company,STATUS_META[v.status].label,`${v.speed} km/h`,v.ignition?"On":"Off",`${fmtDec(v.odometer)} km`]) };
  const headers = ["Vehicle No.","Company","Report Period","Vehicle Status","Location","Speed","Ignition","Odometer","Distance Today","Fuel Level","Camera Channels","Data Availability"];
  const generatedAt = new Date().toLocaleString();
  const rows = list.map(v => {
    let available = `Current fleet snapshot · ${generatedAt}`;
    if (report.id === "overspeed") available = v.speed > threshold ? `Current speed exceeds ${threshold} km/h` : `Current speed at or below ${threshold} km/h`;
    else if (report.id === "gps-distance") available = "Simulated current-day distance estimate";
    else if (["media-files","camera-status"].includes(report.id)) available = "Channel inventory only; no media stream service is connected";
    else if (report.basis === "snapshot") available = `${report.description} No source records are connected.`;
    const distanceToday=overviewFacts(v).find(f=>f.label==="Distance Today")?.value ?? "—";
    return [v.plate,v.company,`${start} – ${end}`,STATUS_META[v.status].label,v.location,`${v.speed} km/h`,v.ignition?"On":"Off",`${fmtDec(v.odometer)} km`,distanceToday,`${v.fuel}%`,v.cameras.join(", "),available];
  });
  return { headers, rows };
}
type ExportSummary = { scope: string; period: string; generatedAt: string; rows: number };
const safeFilename=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]+/g,"-");
function saveBlob(filename:string,blob:Blob){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportCsv(name: string, data: RowSet, summary: ExportSummary) {
  const escape=(s:string)=>`"${s.replace(/"/g,'""')}"`;
  const content=[["Report",name],["Vehicle scope",summary.scope],["Reporting period",summary.period],["Generated at",summary.generatedAt],["Rows generated",String(summary.rows)],[],data.headers,...data.rows].map(r=>r.map(escape).join(",")).join("\n");
  saveBlob(`${safeFilename(name)}.csv`,new Blob([content],{type:"text/csv;charset=utf-8"}));
}
function exportExcel(name:string,data:RowSet,summary:ExportSummary){
  const rows=[["Report",name],["Vehicle scope",summary.scope],["Reporting period",summary.period],["Generated at",summary.generatedAt],["Rows generated",String(summary.rows)],[],data.headers,...data.rows];
  const esc=(v:string)=>v.replace(/[&<>\"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]!));
  const html=`<html><head><meta charset="utf-8"></head><body><table>${rows.map((row,i)=>`<tr>${row.map(cell=>i===6?`<th>${esc(cell)}</th>`:`<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</table></body></html>`;
  saveBlob(`${safeFilename(name)}.xls`,new Blob([html],{type:"application/vnd.ms-excel;charset=utf-8"}));
}
function exportPdf(name:string,data:RowSet,summary:ExportSummary){
  const doc=new jsPDF({orientation:data.headers.length>5?"landscape":"portrait",unit:"mm",format:"a4"});
  const margin=10,pageWidth=doc.internal.pageSize.getWidth(),pageHeight=doc.internal.pageSize.getHeight(),columnWidth=(pageWidth-margin*2)/data.headers.length;
  let y=12;
  doc.setFont("helvetica","bold");doc.setFontSize(13);doc.text(name,margin,y);y+=7;
  doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text(`Scope: ${summary.scope}  |  Period: ${summary.period}`,margin,y);y+=4;doc.text(`Generated: ${summary.generatedAt}  |  Sample rows: ${summary.rows}`,margin,y);y+=7;
  const drawRow=(values:string[],bold=false)=>{
    doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(data.headers.length>8?5:6);
    const lines=values.map(v=>doc.splitTextToSize(v||"—",columnWidth-2));
    const rowHeight=Math.max(6,...lines.map(x=>x.length*2.6+2));
    if(y+rowHeight>pageHeight-margin){doc.addPage();y=margin;}
    let x=margin;
    values.forEach((_,i)=>{doc.rect(x,y,columnWidth,rowHeight);doc.text(lines[i],x+1,y+3);x+=columnWidth;});
    y+=rowHeight;
  };
  drawRow(data.headers,true);data.rows.forEach(row=>drawRow(row));
  saveBlob(`${safeFilename(name)}.pdf`,doc.output("blob"));
}

export default function ReportsPage() {
  const { vehicles } = useFleet();
  const [params] = useSearchParams();
  const initialRange = rangeDates("Last 30 Days");
  const linkedReportId = params.get("report");
  const linkedReport = CATALOG.find(r => r.id === linkedReportId || r.id === `legacy-${linkedReportId}`);
  const [category,setCategory]=useState<CategoryId|"all">(linkedReport?.category ?? "all");
  const [tab,setTab]=useState<TabId>("all");
  const [page,setPage]=useState(1);
  const [query,setQuery]=useState(linkedReport?.name ?? "");
  const [linkedFilter,setLinkedFilter]=useState(Boolean(linkedReport));
  const [selectedVehicles,setSelectedVehicles]=useState<string[]>([]);
  const [vehicleMenu,setVehicleMenu]=useState(false);
  const [reportType,setReportType]=useState("all");
  const [period,setPeriod]=useState("Last 30 Days");
  const [start,setStart]=useState(initialRange[0]);
  const [end,setEnd]=useState(initialRange[1]);
  const [startTime,setStartTime]=useState("00:00");
  const [endTime,setEndTime]=useState("23:59");
  const [advanced,setAdvanced]=useState(false);
  const [fav,setFav]=useState<string[]>([]);
  const [generated,setGenerated]=useState<Generated[]>([]);
  const [schedules,setSchedules]=useState<ReportSchedule[]>([]);
  const [scheduleEditor,setScheduleEditor]=useState<{report:Report;cadence:string}|null>(null);
  const [modal,setModal]=useState<Report|null>(null);
  const [viewing,setViewing]=useState<Report|null>(null);
  const [output,setOutput]=useState("CSV");
  const [threshold,setThreshold]=useState(80);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const availableVehicles=DEMO_REPORT_VEHICLES;
  const chosen=selectedVehicles.length===0?vehicles:vehicles.filter(v=>selectedVehicles.includes(v.plate));
  const visibleCatalog=useMemo(()=>CATALOG.filter(r=>{
    const textMatch=linkedFilter?r.id===linkedReport?.id:r.name.toLowerCase().includes(query.toLowerCase())||r.description.toLowerCase().includes(query.toLowerCase());
    const categoryMatch=category==="all"||r.category===category;
    const typeMatch=reportType==="all"||r.basis===reportType;
    const fixtureRows=DEMO_REPORT_RECORDS.filter(row=>row.reportId===r.id&&row.date>=start&&row.date<=end&&(selectedVehicles.length===0||selectedVehicles.includes(row.plate)));
    const dateVehicleMatch=fixtureRows.length>0||DEMO_REPORT_RECORDS.every(row=>row.reportId!==r.id);
    return textMatch&&categoryMatch&&typeMatch&&dateVehicleMatch;
  }),[category,query,linkedFilter,linkedReport?.id,reportType,start,end,selectedVehicles]);
  const shown=useMemo(()=>{
    if(tab==="mine") return generated.map(g=>({kind:"generated" as const,report:CATALOG.find(r=>r.id===g.reportId)!,generated:g}));
    if(tab==="scheduled") return schedules.map(s=>({kind:"catalog" as const,report:CATALOG.find(r=>r.id===s.reportId)!}));
    if(tab==="favourites") return CATALOG.filter(r=>fav.includes(r.id)).map(report=>({kind:"catalog" as const,report}));
    return visibleCatalog.map(report=>({kind:"catalog" as const,report}));
  },[tab,generated,visibleCatalog,fav,schedules]);
  const pageSize=8;
  const pageCount=Math.max(1,Math.ceil(shown.length/pageSize));
  const pageRows=shown.slice((page-1)*pageSize,page*pageSize);
  const pageNumbers=Array.from({length:Math.min(pageCount,5)},(_,i)=>Math.max(1,Math.min(pageCount-4,page-2))+i);
  const chosenScope=selectedVehicles.length===0?"All five demo vehicles":`${selectedVehicles.length} demo vehicle${selectedVehicles.length===1?"":"s"} selected`;
  const changePeriod=(value:string)=>{setPeriod(value);if(value!=="Custom"){const [from,to]=rangeDates(value);setStart(from);setEnd(to);setPage(1);}};
  const openGenerator=(report:Report)=>{setVehicleMenu(false);setError("");setMessage("");setModal(report);};
  const toggleSchedule=(report:Report)=>{
    if(schedules.some(s=>s.reportId===report.id)){
      setSchedules(curr=>curr.filter(s=>s.reportId!==report.id));
      setMessage(`${report.name} removed from Scheduled Reports.`);
    }else{
      setSchedules(curr=>[...curr,{reportId:report.id,cadence:"Weekly",scope:chosenScope}]);
      setMessage(`${report.name} scheduled to run weekly for ${chosenScope}.`);
    }
  };
  const saveSchedule=()=>{
    if(!scheduleEditor)return;
    setSchedules(curr=>curr.map(s=>s.reportId===scheduleEditor.report.id?{...s,cadence:scheduleEditor.cadence,scope:chosenScope}:s));
    setMessage(`${scheduleEditor.report.name} schedule updated.`);setScheduleEditor(null);
  };

  const toggleVehicle=(plate:string)=>setSelectedVehicles(curr=>curr.includes(plate)?curr.filter(p=>p!==plate):[...curr,plate]);
  const runGeneration=async()=>{
    if(!modal)return;
    if(new Date(`${start}T00:00:00`)>new Date(`${end}T23:59:59`)){setError("The end date must be the same as or later than the start date.");return;}
    const report=modal;
    const id=`${Date.now()}`;
    const createdAt=new Date().toLocaleString();
    setBusy(true);setError("");setMessage("");setTab("mine");setPage(1);
    setGenerated(curr=>[{id,reportId:report.id,reportName:report.name,created:createdAt,scope:chosenScope,rows:0,format:output,status:"Processing"},...curr]);
    await new Promise(resolve=>setTimeout(resolve,650));
    const data=reportRows(report,chosen,start,end,threshold,startTime,endTime,selectedVehicles);
    if(!data.rows.length){
      const failure="No demo records match the selected vehicles and reporting period.";
      setGenerated(curr=>curr.map(g=>g.id===id?{...g,status:"Failed",failure}:g));
      setBusy(false);setError(failure);setModal(null);setTab("mine");setPage(1);return;
    }
    const summary={scope:chosenScope,period:`${start} – ${end}`,generatedAt:createdAt,rows:data.rows.length};
    try{
      if(output==="CSV")exportCsv(report.name,data,summary);
      else if(output==="Excel")exportExcel(report.name,data,summary);
      else exportPdf(report.name,data,summary);
    }catch(e){
      const failure=`Could not create the ${output} sample file: ${e instanceof Error?e.message:"unknown export error"}`;
      setGenerated(curr=>curr.map(g=>g.id===id?{...g,status:"Failed",failure}:g));setBusy(false);setError(failure);return;
    }
    setGenerated(curr=>curr.map(g=>g.id===id?{...g,rows:data.rows.length,status:"Ready"}:g));
    setBusy(false);setMessage(`${report.name} generated for ${chosenScope}. ${data.rows.length} sample row${data.rows.length===1?"":"s"} included.`);
    setModal(null);setTab("mine");setPage(1);
  };
  const viewReport=(r:Report)=>{setVehicleMenu(false);setViewing(r);};

  return <div className="flex h-full min-h-0 bg-[#f7f9fc] text-navy-900">
    <aside className="flex w-[200px] shrink-0 flex-col border-r border-[#233b5a] bg-[#0b1f3a] text-white">
      <div className="border-b border-white/10 px-3 py-3 text-[11px] font-bold uppercase tracking-wide text-white/75">▣ Report Library</div>
      <button onClick={()=>{setCategory("all");setTab("all");setPage(1);setLinkedFilter(false);}} className={cn("mx-2 mt-2 flex h-10 items-center gap-2 rounded-md px-2 text-left text-xs font-semibold",category==="all"?"bg-[#183a63] text-white":"text-white/85 hover:bg-white/10")}><FileBarChart2 className="size-4"/><span className="flex-1">All Reports</span><b className="rounded bg-white/15 px-1.5 py-0.5 tabular-nums">{CATALOG.length}</b></button>
      <div className="mt-5 border-t border-white/10 px-3 pt-3 text-[10px] font-semibold uppercase tracking-wider text-white/55">Categories</div>
      <nav className="mt-1 space-y-0.5 px-2">{CATEGORIES.map(c=>{const Icon=c.icon;return <button key={c.id} onClick={()=>{setCategory(c.id);setTab("all");setPage(1);setLinkedFilter(false);}} className={cn("flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs",category===c.id?"bg-[#183a63] font-semibold text-white":"text-white/80 hover:bg-white/10")}><Icon className="size-4 shrink-0"/><span className="min-w-0 flex-1 whitespace-normal text-[11px] leading-3">{c.name}</span><span className="rounded bg-white/15 px-1.5 py-0.5 tabular-nums">{CATALOG.filter(r=>r.category===c.id).length}</span></button>;})}</nav>
      <div className="mt-auto p-3"><div className="rounded-md bg-white/5 p-2.5 text-[11px] leading-4 text-white/70"><b className="mb-1 block text-white">Custom reporting</b>Contact support for bespoke reporting needs.</div></div>
    </aside>
    <main className="min-w-0 flex-1 overflow-y-auto scroll-thin">
      <div className="space-y-2.5 px-5 py-3">
        <header className="flex min-h-[54px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div><h1 className="text-[23px] font-bold leading-7 tracking-tight text-[#0b1f3a]">Reports &amp; Analytics</h1><p className="mt-0.5 text-xs text-navy-700">Manage, generate and analyse your vehicle and operational reports.</p></div>
          <div className="flex items-center gap-2"><label className="relative"><CalendarDays className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-navy-600"/><select aria-label="Reporting period" value={period} onChange={e=>changePeriod(e.target.value)} className="h-8 rounded border border-navy-200 bg-white pl-8 pr-7 text-xs font-semibold"><option>Last 30 Days</option><option>Last 7 Days</option><option>Today</option><option>Custom</option></select></label><Button variant="outline" size="sm" className="h-8 bg-white px-3" onClick={()=>{setQuery("");setLinkedFilter(false);setMessage("Report list refreshed from demo fixtures.");}}><RefreshCw className="size-3.5"/>Refresh</Button><Button size="sm" className="h-8 px-3" onClick={()=>openGenerator(CATALOG[0])}><Plus className="size-3.5"/>Generate Report</Button></div>
        </header>
        {tab==="all"&&<section aria-label="Report filters" className="rounded-md border border-navy-200 bg-white p-2">
          <div className="flex min-w-0 items-center gap-2">
            <label className="relative min-w-[120px] flex-[1.4]"><Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-navy-400"/><input aria-label="Search Reports" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);setLinkedFilter(false);}} placeholder="Search reports..." className="h-8 w-full rounded border border-navy-200 bg-white pl-8 pr-2 text-xs outline-none focus:border-electric-400"/></label>
            <div className="relative w-[13%] min-w-[112px] shrink"><button aria-label="Vehicle filter" onClick={()=>setVehicleMenu(o=>!o)} className="flex h-8 w-full items-center justify-between rounded border border-navy-200 bg-white px-2.5 text-xs"><span className="truncate">{selectedVehicles.length?`${selectedVehicles.length} vehicle${selectedVehicles.length===1?"":"s"} selected`:"All Vehicles"}</span><ChevronDown className="size-3.5 shrink-0"/></button>{vehicleMenu&&<div className="absolute right-0 top-9 z-30 max-h-64 w-64 overflow-y-auto rounded-md border border-navy-200 bg-white p-2 shadow-xl"><button onClick={()=>setSelectedVehicles([])} className="mb-1 w-full rounded px-2 py-1.5 text-left text-xs font-semibold text-electric-700 hover:bg-navy-50">All authorised demo vehicles</button>{availableVehicles.map(v=><label key={v.plate} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-navy-50"><input type="checkbox" checked={selectedVehicles.includes(v.plate)} onChange={()=>toggleVehicle(v.plate)} className="accent-blue-600"/><span>{v.plate}</span><span className="ml-auto max-w-24 truncate text-navy-500">{v.company}</span></label>)}</div>}</div>
            <select aria-label="Category filter" value={category} onChange={e=>{setCategory(e.target.value as CategoryId|"all");setPage(1);}} className="h-8 w-[14%] min-w-[122px] shrink rounded border border-navy-200 bg-white px-2 text-xs"><option value="all">All Categories</option>{CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select aria-label="Report Type filter" value={reportType} onChange={e=>{setReportType(e.target.value);setPage(1);}} className="h-8 w-[13%] min-w-[112px] shrink rounded border border-navy-200 bg-white px-2 text-xs"><option value="all">All Types</option><option value="trip">Trip</option><option value="vehicle">Vehicle</option><option value="alarm">Event / Alarm</option><option value="snapshot">Snapshot</option><option value="utilisation">Utilisation</option></select>
            <button onClick={()=>setAdvanced(o=>!o)} aria-expanded={advanced} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded border border-navy-200 bg-white px-2.5 text-xs font-medium",advanced&&"border-electric-400 bg-electric-50")}><Filter className="size-3.5"/>More Filters<ChevronDown className="size-3"/></button>
            <button onClick={()=>{setQuery("");setCategory("all");setReportType("all");setSelectedVehicles([]);setPeriod("Last 30 Days");const [from,to]=rangeDates("Last 30 Days");setStart(from);setEnd(to);setAdvanced(false);setLinkedFilter(false);setPage(1);}} className="h-8 shrink-0 px-1.5 text-xs font-semibold text-navy-700 hover:text-electric-700">Clear</button>
          </div>
          {advanced&&<div className="mt-2 flex flex-wrap items-center gap-2 border-t border-navy-100 pt-2"><span className="text-[11px] font-semibold text-navy-600">Reporting dates</span><label className="flex h-7 items-center gap-1 rounded border border-navy-200 px-2 text-[11px]">From<input aria-label="Start date" type="date" value={start} onChange={e=>{setStart(e.target.value);setPage(1);}} className="h-6 border-0 bg-transparent p-0 text-[11px]"/></label><label className="flex h-7 items-center gap-1 rounded border border-navy-200 px-2 text-[11px]">To<input aria-label="End date" type="date" value={end} onChange={e=>{setEnd(e.target.value);setPage(1);}} className="h-6 border-0 bg-transparent p-0 text-[11px]"/></label><label className="flex h-7 items-center gap-1 rounded border border-navy-200 px-2 text-[11px]">Overspeed threshold<input type="number" min="1" max="200" value={threshold} onChange={e=>setThreshold(Number(e.target.value))} className="h-6 w-14 border-0 p-0 text-[11px]"/>km/h</label></div>}
        </section>}
        <div className="flex h-8 items-end gap-6 border-b border-navy-200">{([ ["all","All Reports"],["mine","My Reports"],["scheduled","Scheduled Reports"],["favourites","Favourites"] ] as [TabId,string][]).map(([key,label])=><button key={key} onClick={()=>{setTab(key);setPage(1);}} className={cn("h-8 border-b-2 px-1 text-xs font-semibold",tab===key?"border-electric-500 text-navy-900":"border-transparent text-navy-600 hover:text-navy-900")}>{label}</button>)}</div>
        {message&&<div role="status" className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">{message}<button aria-label="Dismiss" onClick={()=>setMessage("")}><X className="size-3.5"/></button></div>}
        <section className="overflow-hidden rounded-md border border-navy-200 bg-white">
          <div className="flex h-11 items-center border-b border-navy-100 bg-[#f6f8fc] px-3"><h2 className="text-sm font-bold text-navy-900">{tab==="mine"?"My Reports":tab==="scheduled"?"Scheduled Reports":tab==="favourites"?"Favourite Reports":"Available Reports"} <span className="font-semibold text-navy-600">({shown.length})</span></h2>{tab==="all"&&<span className="ml-auto text-[10px] text-navy-500">Simulated demo report records</span>}</div>
                    {tab==="mine"||tab==="scheduled"||tab==="favourites"?<div className="overflow-x-auto">{shown.length===0?<div className="px-4 py-12 text-center text-xs text-navy-500">{tab==="mine"?"No reports generated in this session yet.":tab==="scheduled"?"No reports are scheduled in the current dataset.":"No favourites yet. Use the star beside a report to save it."}</div>:<table className="w-full min-w-[720px] text-xs"><thead className="bg-[#f0f4fa] text-left text-[11px]"><tr>{["Report Name","Scope","Created","Rows","Status","Actions"].map(x=><th key={x} className="px-3 py-2.5 font-semibold">{x}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{pageRows.map((item)=>{const r=item.report;const g=item.kind==="generated"?item.generated:null;const schedule=schedules.find(s=>s.reportId===r.id);const status=g?.status??(schedule?"Scheduled":"Demo data");return <tr key={g?.id??r.id} className="hover:bg-navy-50"><td className="px-3 py-2 font-semibold">{g?.reportName??r.name}</td><td className="px-3 py-2">{g?.scope??schedule?.scope??"—"}</td><td className="px-3 py-2">{g?.created??schedule?.cadence??"—"}</td><td className="px-3 py-2 tabular-nums">{g?.rows??"—"}</td><td className="px-3 py-2"><span className={cn("rounded-full px-2 py-1 text-[11px]",status==="Ready"||status==="Demo data"?"bg-emerald-50 text-emerald-700":status==="Processing"?"bg-blue-50 text-blue-700":status==="Failed"?"bg-amber-50 text-amber-700":"bg-violet-50 text-violet-700")} title={g?.failure}>{status}</span></td><td className="px-3 py-2">{tab==="scheduled"?<div className="flex gap-1"><button onClick={()=>setScheduleEditor({report:r,cadence:schedule?.cadence??"Weekly"})} className="rounded border border-navy-200 px-2 py-1 text-[11px]">Edit</button><button onClick={()=>setSchedules(curr=>curr.filter(s=>s.reportId!==r.id))} className="rounded border border-navy-200 px-2 py-1 text-[11px]">Delete</button></div>:<button onClick={()=>openGenerator(r)} className="rounded border border-navy-200 px-2 py-1 text-[11px]">Generate</button>}</td></tr>;})}</tbody></table>}</div>:<div className="overflow-x-auto"><table className="w-full min-w-[760px] table-fixed text-xs"><thead className="bg-[#f0f4fa]"><tr className="text-left text-[11px] font-semibold text-navy-800">{[["Report Name","w-[17%]"],["Category","w-[14%]"],["Description","w-[27%]"],["Last Generated","w-[14%]"],["Status","w-[11%]"],["Actions","w-[17%]"]].map(([h,w])=><th key={h} className={cn("px-2.5 py-2",w)}>{h}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{pageRows.map(({report:r})=>{const f=fav.includes(r.id);const schedule=schedules.find(s=>s.reportId===r.id);const generatedEntry=generated.find(g=>g.reportId===r.id);const idx=CATALOG.indexOf(r);const baselineStatus=r.id==="daily-activity"?"Scheduled":r.id==="overspeed"?"Failed":idx%5===0||["trip-summary","gps-distance","ignition-idle","stop-report","gps-gaps","harsh-braking","media-files","safety-history","fuel-ledger"].includes(r.id)?"Ready":"Not Generated";const status=generatedEntry?.status??(schedule?"Scheduled":baselineStatus);const last=generatedEntry?.status==="Ready"?generatedEntry.created:baselineStatus==="Ready"?new Date(SIM_NOW_MS-(idx+1)*86_400_000).toLocaleString():"—";return <tr key={r.id} className="hover:bg-[#f7faff]"><td className="px-2.5 py-2 font-semibold text-navy-900">{r.name}</td><td className="px-2.5 py-2 text-navy-700">{CATEGORIES.find(c=>c.id===r.category)?.name}</td><td className="px-2.5 py-2 text-navy-700">{r.description}</td><td className="px-2.5 py-2 tabular-nums text-navy-700">{last??"—"}</td><td className="px-2.5 py-2"><span className={cn("whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-medium",status==="Ready"?"bg-emerald-50 text-emerald-700":status==="Scheduled"?"bg-violet-50 text-violet-700":"bg-slate-100 text-slate-600")}>{status}</span></td><td className="px-2 py-2"><div className="flex items-center gap-1"><button aria-label={`View ${r.name}`} title="View report data" onClick={()=>viewReport(r)} className="rounded border border-navy-200 p-1.5 hover:bg-navy-50"><Eye className="size-3.5"/></button><button aria-label={`Generate ${r.name}`} title="Generate report" onClick={()=>openGenerator(r)} className="rounded border border-electric-200 p-1.5 text-electric-700 hover:bg-electric-50"><span className="text-[11px]">▶</span></button><button aria-label={f?"Remove favourite":"Add favourite"} title="Favourite" onClick={()=>setFav(curr=>f?curr.filter(id=>id!==r.id):[...curr,r.id])} className={cn("rounded p-1.5",f?"text-amber-500":"text-navy-400 hover:text-amber-500")}><Star className={cn("size-4",f&&"fill-current")}/></button>{schedule?<><button title="Edit schedule" aria-label={`Edit schedule for ${r.name}`} onClick={()=>setScheduleEditor({report:r,cadence:schedule.cadence})} className="rounded p-1.5 text-navy-500"><Pencil className="size-3.5"/></button><button title="Delete schedule" aria-label={`Delete schedule for ${r.name}`} onClick={()=>setSchedules(curr=>curr.filter(item=>item.reportId!==r.id))} className="rounded p-1.5 text-navy-500"><Trash2 className="size-3.5"/></button></>:<button title="Schedule report" aria-label={`Schedule ${r.name}`} onClick={()=>toggleSchedule(r)} className="rounded p-1.5 text-navy-400 hover:text-electric-600"><CalendarDays className="size-3.5"/></button>}</div></td></tr>;})}</tbody></table>{shown.length===0&&<div className="px-4 py-10 text-center text-xs text-navy-500">No demo reports match these filters. Try widening the reporting dates or clearing filters.</div>}</div>}
          <div className="flex h-10 items-center justify-between border-t border-navy-100 px-3 text-xs text-navy-600"><span>Showing {shown.length?(page-1)*pageSize+1:0}–{Math.min(page*pageSize,shown.length)} of {shown.length} reports</span><div className="flex items-center gap-1"><button disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))} className="rounded border border-navy-200 p-1 disabled:opacity-40" aria-label="Previous page"><ChevronLeft className="size-4"/></button>{pageNumbers.map(n=><button key={n} onClick={()=>setPage(n)} aria-current={page===n?"page":undefined} className={cn("rounded border px-2 py-1",page===n?"border-electric-500 bg-electric-500 font-semibold text-white":"border-navy-200")}>{n}</button>)}{pageCount>5&&pageNumbers[pageNumbers.length-1]<pageCount&&<span className="px-1">…</span>}<button disabled={page>=pageCount} onClick={()=>setPage(p=>Math.min(pageCount,p+1))} className="rounded border border-navy-200 p-1 disabled:opacity-40" aria-label="Next page"><ChevronRight className="size-4"/></button></div></div>
        </section>
      </div>
    </main>
    {modal&&<div className="fixed inset-0 z-[2000] flex items-center justify-center bg-navy-950/40 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-label="Generate report" className="max-h-[90vh] w-full max-w-[600px] overflow-y-auto rounded-lg border border-navy-200 bg-white shadow-xl"><header className="flex items-center justify-between border-b border-navy-200 px-5 py-4"><div><h2 className="text-lg font-bold">Generate Report</h2><p className="mt-0.5 text-xs text-navy-600">Configure scope and reporting period.</p></div><button onClick={()=>setModal(null)} aria-label="Close" className="rounded p-1 text-navy-500 hover:bg-navy-100"><X className="size-4"/></button></header><div className="space-y-4 p-5"><div className="rounded-md border border-navy-200 bg-navy-50/60 p-3"><div className="text-[10px] font-bold uppercase tracking-wide text-navy-500">Selected report</div><div className="mt-1 text-sm font-semibold">{modal.name}</div><p className="mt-1 text-xs text-navy-600">{modal.description}</p></div><label className="block space-y-1.5"><span className="text-xs font-semibold">Vehicles</span><button type="button" onClick={()=>setVehicleMenu(v=>!v)} className="flex h-10 w-full items-center justify-between rounded border border-navy-200 px-3 text-left text-xs">{chosenScope}<ChevronDown className="size-4"/></button>{vehicleMenu&&<div className="max-h-44 overflow-y-auto rounded border border-navy-200 p-2">{availableVehicles.map(v=><label key={v.plate} className="flex items-center gap-2 px-2 py-1 text-xs"><input type="checkbox" checked={selectedVehicles.includes(v.plate)} onChange={()=>toggleVehicle(v.plate)}/>{v.plate} · {v.company}</label>)}<button onClick={()=>setSelectedVehicles([])} className="p-2 text-xs text-electric-700">All five demo vehicles</button></div>}</label><div className="grid grid-cols-2 gap-3"><label className="space-y-1.5"><span className="block text-xs font-semibold">Start date</span><input type="date" value={start} onChange={e=>setStart(e.target.value)} className="h-10 w-full rounded border border-navy-200 px-3 text-xs"/></label><label className="space-y-1.5"><span className="block text-xs font-semibold">End date</span><input type="date" value={end} onChange={e=>setEnd(e.target.value)} className="h-10 w-full rounded border border-navy-200 px-3 text-xs"/></label></div>{modal.basis==="trip"&&<div className="grid grid-cols-2 gap-3"><label className="space-y-1.5 text-xs font-semibold">Start time<input type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 px-2"/></label><label className="space-y-1.5 text-xs font-semibold">End time<input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)} className="mt-1 h-9 w-full rounded border border-navy-200 px-2"/></label></div>}{modal.id==="overspeed"&&<label className="block space-y-1.5 text-xs font-semibold">Overspeed threshold (km/h)<input type="number" value={threshold} onChange={e=>setThreshold(Number(e.target.value))} className="h-9 w-full rounded border border-navy-200 px-3"/></label>}<fieldset><legend className="mb-2 text-xs font-semibold">Output format</legend><div className="flex gap-2">{["PDF","Excel","CSV"].map(f=><label key={f} className={cn("flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-xs",output===f?"border-electric-500 bg-electric-50":"border-navy-200")}><input type="radio" name="format" value={f} checked={output===f} onChange={()=>setOutput(f)}/>{f}</label>)}</div></fieldset><p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-800">Simulated UI-test records only. They are not live GPS, camera, fuel, safety, school or billing data and are not connected to a report backend.</p>{error&&<p role="alert" className="text-xs text-red-700">{error}</p>}</div><footer className="flex justify-end gap-2 border-t border-navy-200 px-5 py-3"><Button variant="outline" onClick={()=>setModal(null)}>Cancel</Button><Button onClick={runGeneration} disabled={busy}>{busy?"Generating…":"Generate"}</Button></footer></section></div>}
    {scheduleEditor&&<div className="fixed inset-0 z-[2100] flex items-center justify-center bg-navy-950/40 p-4"><section role="dialog" aria-modal="true" aria-label="Edit report schedule" className="w-full max-w-md rounded-lg border border-navy-200 bg-white shadow-xl"><header className="flex items-center justify-between border-b border-navy-200 px-4 py-3"><div><h2 className="text-sm font-bold">Schedule Report</h2><p className="mt-0.5 text-xs text-navy-500">{scheduleEditor.report.name}</p></div><button onClick={()=>setScheduleEditor(null)} aria-label="Close schedule editor"><X className="size-4"/></button></header><div className="space-y-3 p-4"><label className="block space-y-1.5 text-xs font-semibold">Run frequency<select value={scheduleEditor.cadence} onChange={e=>setScheduleEditor(curr=>curr?{...curr,cadence:e.target.value}:curr)} className="h-9 w-full rounded border border-navy-200 bg-white px-2 font-normal"><option>Daily</option><option>Weekly</option><option>Monthly</option></select></label><div className="rounded bg-navy-50 px-3 py-2 text-xs text-navy-600">Vehicle scope: {chosenScope}<br/>Schedule is simulated locally for interface testing.</div></div><footer className="flex justify-between border-t border-navy-200 px-4 py-3"><button onClick={()=>{setSchedules(curr=>curr.filter(s=>s.reportId!==scheduleEditor.report.id));setMessage(`${scheduleEditor.report.name} schedule deleted.`);setScheduleEditor(null);}} className="text-xs font-semibold text-red-700">Delete schedule</button><div className="flex gap-2"><Button variant="outline" onClick={()=>setScheduleEditor(null)}>Cancel</Button><Button onClick={saveSchedule}>Save Schedule</Button></div></footer></section></div>}
    {viewing&&<div className="fixed inset-0 z-[2000] flex items-center justify-center bg-navy-950/40 p-4"><section role="dialog" aria-modal="true" className="max-h-[85vh] w-full max-w-3xl overflow-auto rounded-lg bg-white shadow-xl"><header className="flex items-center justify-between border-b px-4 py-3"><div><h2 className="text-sm font-bold">{viewing.name}</h2><p className="text-xs text-navy-500">{viewing.description} · Current demo dataset</p></div><button onClick={()=>setViewing(null)} aria-label="Close view"><X className="size-4"/></button></header><PreviewTable data={reportRows(viewing,chosen,start,end,threshold,startTime,endTime,selectedVehicles)}/><footer className="flex justify-end gap-2 border-t p-3"><Button variant="outline" onClick={()=>setViewing(null)}>Close</Button><Button onClick={()=>{exportCsv(viewing.name,reportRows(viewing,chosen,start,end,threshold,startTime,endTime,selectedVehicles),{scope:chosenScope,period:`${start} – ${end}`,generatedAt:new Date().toLocaleString(),rows:reportRows(viewing,chosen,start,end,threshold,startTime,endTime,selectedVehicles).rows.length});setViewing(null);}}>Export CSV</Button></footer></section></div>}
  </div>;
}
function PreviewTable({data}:{data:RowSet}){return <div className="max-h-[55vh] overflow-auto"><table className="w-full min-w-[650px] text-xs"><thead className="sticky top-0 bg-navy-50"><tr>{data.headers.map(h=><th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-navy-100">{data.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j} className="px-3 py-2">{cell}</td>)}</tr>)}</tbody></table>{!data.rows.length&&<p className="p-8 text-center text-xs text-navy-500">No matching records are present in the selected demo data.</p>}</div>}
