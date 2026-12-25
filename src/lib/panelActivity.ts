import { useSyncExternalStore } from "react";

/*
 * ACTIVE PANEL COUNT
 *
 * The status footer lives outside the routed page, but "Active Panels" is a
 * property of the video wall. A tiny external store lets the wall publish the
 * real count upward without prop-drilling through AppLayout or inventing a
 * placeholder figure. Nothing here is simulated: it is exactly the number of
 * panels that currently hold a camera.
 */

let count = 0;
let hasWall = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Called by the video wall whenever its assigned-panel count changes. */
export function publishActivePanels(next: number) {
  if (next === count && hasWall) return;
  count = next;
  hasWall = true;
  emit();
}

/** Called when the wall unmounts, so stale figures are not left behind. */
export function clearActivePanels() {
  if (!hasWall && count === 0) return;
  count = 0;
  hasWall = false;
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The live count, or `undefined` when no video wall has published one. */
export function useActivePanels(): number | undefined {
  const value = useSyncExternalStore(
    subscribe,
    () => count,
    () => count
  );
  const present = useSyncExternalStore(
    subscribe,
    () => hasWall,
    () => hasWall
  );
  return present ? value : undefined;
}
