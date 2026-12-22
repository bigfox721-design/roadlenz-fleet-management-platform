import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { useFleet } from "@/context/FleetContext";
import { DATE_RANGE_OPTIONS, buildConnectivityTrend } from "@/data/fleetData";
import { companySummary, filterVehicles } from "@/lib/fleet";
import { fmtClock, fmtPct } from "@/lib/format";
import type { CompanyName, StatusFilter, TrendRange, VehicleStatus } from "@/types/fleet";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import {
  CompanySummaryTable,
  ConnectivityChart,
  DashboardPanel,
  FilteredRecordsPanel,
  KPI_ICONS,
  KpiCard,
  MovementAnalytics,
  QuickReportCards,
  RecentAlarms,
  StatusDoughnut,
} from "@/components/dashboard/DashboardWidgets";
import { STATUS_META } from "@/lib/status";
import { usePreferences } from "@/context/PreferencesContext";

export default function DashboardPage() {
  const { vehicles, counts, selectedPlate, selectVehicle, lastUpdated, setStatusFilter, setCompanyFilter } = useFleet();
  const navigate = useNavigate();
  const { preferences } = usePreferences();

  const [range, setRange] = useState<string>("Today");
  const [trendRange, setTrendRange] = useState<TrendRange>("1H");
  const [kpiFilter, setKpiFilter] = useState<StatusFilter | null>(null);

  const trend = useMemo(
    () => buildConnectivityTrend(trendRange, counts.online, counts.offline),
    [trendRange, counts.online, counts.offline]
  );
  const companyRows = useMemo(() => companySummary(vehicles), [vehicles]);
  const filteredRecords = useMemo(
    () => (kpiFilter ? filterVehicles(vehicles, { status: kpiFilter }) : []),
    [vehicles, kpiFilter]
  );

  const pct = (n: number) => fmtPct(n, counts.total);

  const kpis: { key: StatusFilter; label: string; value: number; sub: string; icon: typeof KPI_ICONS.total; accent: string }[] = [
    { key: "all", label: "Total Vehicles", value: counts.total, sub: "All registered units", icon: KPI_ICONS.total, accent: "#0b1f3a" },
    { key: "online", label: "Online", value: counts.online, sub: pct(counts.online) + " of fleet", icon: KPI_ICONS.online, accent: STATUS_META.online.hex },
    { key: "driving", label: "Driving", value: counts.driving, sub: pct(counts.driving) + " of fleet", icon: KPI_ICONS.driving, accent: STATUS_META.driving.hex },
    { key: "parked", label: "Parked", value: counts.parked, sub: pct(counts.parked) + " of fleet", icon: KPI_ICONS.parked, accent: STATUS_META.parked.hex },
    { key: "offline", label: "Offline", value: counts.offline, sub: pct(counts.offline) + " of fleet", icon: KPI_ICONS.offline, accent: STATUS_META.offline.hex },
    { key: "alarm", label: "Active Alarms", value: counts.alarm, sub: counts.alarm === 0 ? "No active alarms" : "Requires action", icon: KPI_ICONS.alarm, accent: STATUS_META.alarm.hex },
  ];

  const toggleKpi = (key: StatusFilter) => setKpiFilter((cur) => (cur === key ? null : key));
  const activeLabel = kpiFilter ? kpis.find((k) => k.key === kpiFilter)?.label ?? "" : "";

  const openLiveFleet = (status: StatusFilter | null, company: CompanyName | null = null) => {
    setStatusFilter(status ?? "all");
    setCompanyFilter(company);
    navigate("/live-fleet");
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-thin">
      <div className={`mx-auto w-full max-w-[1440px] px-4 py-3 ${preferences.compactDashboard ? "space-y-2" : "space-y-3"}`}>
        {/* Heading + controls */}
        <PageHeader
          breadcrumb="Overview / Dashboard"
          title="Fleet Operations Overview"
          actions={
            <>
              <div className="flex h-8 items-center gap-2 rounded-md border border-navy-200 bg-white pl-2.5 pr-1">
                <CalendarDays className="size-3.5 text-navy-500" />
                <span className="text-[11px] font-medium text-navy-500">Period</span>
                <Select value={range} onChange={(e) => setRange(e.target.value)} className="h-7 border-0 bg-transparent pl-1 font-semibold focus:ring-0" aria-label="Date range">
                  {DATE_RANGE_OPTIONS.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </Select>
              </div>
              <div className="flex h-8 items-center gap-2 rounded-md border border-navy-200 bg-white px-2.5">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-st-online opacity-60" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-st-online" />
                </span>
                <span className="text-[11px] text-navy-500">Last updated</span>
                <span className="text-xs font-semibold tabular-nums text-navy-900">{fmtClock(lastUpdated)}</span>
              </div>
            </>
          }
        />

        {/* A. Fleet summary cards */}
        {preferences.showFleetSummary && <div className={`grid grid-cols-6 ${preferences.compactDashboard ? "gap-2" : "gap-3"}`}>
          {kpis.map((k) => (
            <KpiCard
              key={k.key}
              label={k.label}
              value={k.value}
              sub={k.sub}
              icon={k.icon}
              accent={k.accent}
              active={kpiFilter === k.key}
              onClick={() => toggleKpi(k.key)}
            />
          ))}
        </div>}

        {/* Filtered records (driven by KPI cards) */}
        {kpiFilter && (
          <FilteredRecordsPanel
            title={activeLabel}
            vehicles={filteredRecords}
            selectedPlate={selectedPlate}
            onSelect={(plate) => selectVehicle(plate, { fly: true })}
            onOpenLive={() => openLiveFleet(kpiFilter)}
            onClear={() => setKpiFilter(null)}
          />
        )}

        {/* B, C, D */}
        <div className={`grid grid-cols-12 ${preferences.compactDashboard ? "gap-2" : "gap-3"}`}>
          <DashboardPanel
            title="Vehicle Status Distribution"
            description={`${counts.total} vehicles · click a segment to filter`}
            className="col-span-12 xl:col-span-4"
          >
            <StatusDoughnut
              counts={counts}
              activeFilter={kpiFilter}
              onSelect={(s: VehicleStatus) => toggleKpi(s)}
            />
          </DashboardPanel>

          <DashboardPanel
            title="Vehicle Connectivity Trend"
            description="Online vs offline vehicle count"
            className="col-span-12 xl:col-span-4"
          >
            <div className="h-[212px]">
              <ConnectivityChart data={trend} range={trendRange} onRangeChange={setTrendRange} />
            </div>
          </DashboardPanel>

          {preferences.showRecentActivity && <DashboardPanel
            title="Recent Alarms"
            description="Latest alarm events across the fleet"
            className="col-span-12 xl:col-span-4"
          >
            <RecentAlarms onRowClick={(plate) => { selectVehicle(plate, { fly: true }); navigate("/live-fleet"); }} />
          </DashboardPanel>}
        </div>

        {/* E, F */}
        <div className={`grid grid-cols-12 ${preferences.compactDashboard ? "gap-2" : "gap-3"}`}>
          <DashboardPanel
            title="Vehicle Movement Analytics"
            description="Fleet totals · last 7 days"
            className="col-span-12 xl:col-span-4"
          >
            <MovementAnalytics />
          </DashboardPanel>

          <DashboardPanel
            title="Company-wise Vehicle Summary"
            description="Click a company to open its vehicles in Live Fleet"
            className="col-span-12 xl:col-span-8"
            actions={
              <Button variant="link" size="xs" onClick={() => openLiveFleet(null)} className="font-semibold">
                View Live Fleet
              </Button>
            }
          >
            <CompanySummaryTable rows={companyRows} onCompanyClick={(c) => openLiveFleet(null, c)} />
          </DashboardPanel>
        </div>

        {/* G */}
        <DashboardPanel title="Quick Report Access" description="Generate or review fleet reports">
          <QuickReportCards />
        </DashboardPanel>

        <p className="pb-1 text-[11px] text-navy-400">
          Telemetry shown is simulated for demonstration. Status: {counts.online} online · {counts.driving} driving · {counts.parked} parked ·{" "}
          {counts.offline} offline. Feed updates every 4 seconds.
        </p>
      </div>
    </div>
  );
}
