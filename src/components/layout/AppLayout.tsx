import { Outlet } from "react-router-dom";
import { TopNav } from "@/components/layout/TopNav";
import { StatusFooter } from "@/components/layout/StatusFooter";

/** Shell: fixed top navigation, scrollable/fixed content region, compact status bar. */
export function AppLayout() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-page [height:100dvh]">
      <TopNav />
      <main className="flex min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <Outlet />
      </main>
      <StatusFooter />
    </div>
  );
}
