import { Outlet } from "react-router-dom";
import { TopNav } from "@/components/layout/TopNav";
import { StatusFooter } from "@/components/layout/StatusFooter";

/** Shell: fixed top navigation, scrollable/fixed content region, compact status bar. */
export function AppLayout() {
  return (
    /*
     * Shell owns the viewport height and never scrolls. Every child is a flex
     * item with an explicit min-h-0 so a tall page cannot push the footer out
     * of view; only the designated inner regions are allowed to scroll.
     */
    <div className="flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden bg-page">
      <TopNav />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>
      <StatusFooter />
    </div>
  );
}
