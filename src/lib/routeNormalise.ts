import { NAV_ITEMS } from "@/components/layout/TopNav";

/**
 * Normalise path-style deep links onto the hash router.
 *
 * The app is served from static hosts (and the single-file production build)
 * where there are no server rewrites, so HashRouter owns every route. A link
 * such as `/track` — typed by hand, bookmarked, or shared — would otherwise
 * reach React with an empty hash. HashRouter then falls through to "/" and the
 * catch-all sends the user to the Dashboard, silently losing the intended page.
 *
 * If the path matches a known route we rewrite it to `/#<path>` before the
 * router is created, preserving the query string. Anything else is left alone
 * so that "/" still redirects to the Dashboard.
 */
export const ROUTE_PATHS = new Set(NAV_ITEMS.map((item) => item.to));

export function normalisePathToHash(
  location: Pick<Location, "pathname" | "search" | "hash"> = window.location,
  history: Pick<History, "replaceState"> = window.history
): void {
  const { pathname, search, hash } = location;
  if (hash) return; // already a hash route
  const path = pathname.replace(/\/+$/, ""); // "/track/" -> "/track"
  if (!path || !ROUTE_PATHS.has(path)) return; // "/" keeps the default redirect
  history.replaceState(null, "", `/${search}#${path}`);
}
