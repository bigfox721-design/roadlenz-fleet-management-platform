import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { FleetProvider } from "@/context/FleetContext";
import { AppLayout } from "@/components/layout/AppLayout";
import DashboardPage from "@/pages/DashboardPage";
import LiveFleetPage from "@/pages/LiveFleetPage";
import { TrackPage } from "@/pages/TrackPage";
import VideoMonitorPage from "@/pages/VideoMonitorPage";
import PlaybackPage from "@/pages/PlaybackPage";
import { ServerPage } from "@/pages/PlaceholderPages";
import { OperationsPage } from "@/pages/OperationsPage";
import ReportsAnalyticsPage from "@/pages/ReportsAnalyticsPage";
import { AlertsPage, VehicleManagementPage } from "@/pages/DemoModulePages";
import { MORE_PAGE_ITEMS } from "@/data/moreNavigation";
import { MoreAdminPage } from "@/pages/MoreAdminPage";

/**
 * HashRouter keeps every route (/dashboard, /live-fleet, ...) working when the
 * single-file production build is served from any static host without rewrites.
 */
export default function App() {
  return (
    <FleetProvider>
      <HashRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/live-fleet" element={<LiveFleetPage />} />
            <Route path="/track" element={<TrackPage />} />
            <Route path="/video-monitor" element={<VideoMonitorPage />} />
            <Route path="/playback" element={<PlaybackPage />} />
            <Route path="/reports" element={<ReportsAnalyticsPage />} />
            {MORE_PAGE_ITEMS.map((item) => <Route key={item.id} path={item.path} element={<MoreAdminPage key={item.id} moduleId={item.id} />} />)}
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/vehicles" element={<VehicleManagementPage />} />
            <Route path="/operations" element={<OperationsPage />} />
            <Route path="/operations/:module" element={<OperationsPage />} />
            <Route path="/server" element={<ServerPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </FleetProvider>
  );
}
