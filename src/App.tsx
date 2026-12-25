import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { FleetProvider } from "@/context/FleetContext";
import { FleetAdminProvider } from "@/context/FleetAdminContext";
import { AdministrationProvider } from "@/context/AdministrationContext";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { AppLayout } from "@/components/layout/AppLayout";
import DashboardPage from "@/pages/DashboardPage";
import LiveFleetPage from "@/pages/LiveFleetPage";
import ReportsPage from "@/pages/ReportsPage";
import { OperationsPage } from "@/pages/OperationsPage";
import { ServerPage } from "@/pages/PlaceholderPages";
import { TrackPage } from "@/pages/TrackPage";
import VideoMonitorPage from "@/pages/VideoMonitorPage";
import PlaybackPage from "@/pages/PlaybackPage";
import { FleetAdminPage } from "@/pages/FleetAdminPage";
import { AdministrationPage } from "@/pages/AdministrationPage";
import { MoreAdminPage } from "@/pages/MoreAdminPage";
import { PreferencesPage, ProfilePage, SystemStatusPage } from "@/pages/AccountPages";
import { AlertsPage } from "@/pages/DemoModulePages";
import { MORE_PAGE_ITEMS } from "@/data/moreNavigation";

/** HashRouter keeps every route working on static hosts without rewrites. */
export default function App() {
  return (
    <PreferencesProvider>
    <FleetProvider>
      <FleetAdminProvider>
        <AdministrationProvider>
          <HashRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/live-fleet" element={<LiveFleetPage />} />
                <Route path="/track" element={<TrackPage />} />
                <Route path="/video-monitor" element={<VideoMonitorPage />} />
                <Route path="/playback" element={<PlaybackPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/preferences" element={<PreferencesPage />} />
                <Route path="/system-status" element={<SystemStatusPage />} />
                <Route path="/operations" element={<OperationsPage />} />
                <Route path="/operations/:module" element={<OperationsPage />} />
                <Route path="/administration" element={<Navigate to="/administration/users" replace />} />
                <Route path="/administration/:module" element={<AdministrationPage />} />
                <Route path="/vehicles" element={<FleetAdminPage moduleId="vehicles" />} />
                <Route path="/alerts" element={<AlertsPage />} />
                {MORE_PAGE_ITEMS.filter((item) => !["vehicles", "alerts"].includes(item.id)).map((item) => (
                  <Route
                    key={item.id}
                    path={item.path}
                    element={[
                      "companies", "motorcades", "devices", "device-communication", "sim-inventory",
                      "drivers", "unassigned-devices", "assignments", "vehicle-management",
                    ].includes(item.id) ? <FleetAdminPage moduleId={item.id} /> : <MoreAdminPage moduleId={item.id} />}
                  />
                ))}
                <Route path="/server" element={<ServerPage />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Route>
            </Routes>
          </HashRouter>
        </AdministrationProvider>
      </FleetAdminProvider>
    </FleetProvider>
    </PreferencesProvider>
  );
}
