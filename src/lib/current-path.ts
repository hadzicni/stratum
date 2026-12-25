import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/** Where the user goes, and every path that may still be shown on the way. */
export type Destination = { from: string[]; to: string };

let destination: Destination | null = null;
const listeners = new Set<() => void>();

function setDestination(next: Destination | null) {
  if (next !== destination) {
    destination = next;
    listeners.forEach((listener) => listener());
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Adds another step for who does not wait until the last one is over. */
export const goOn = (
  on: Destination | null,
  pathname: string,
  to: string,
): Destination => ({
  from: on && on.to !== pathname ? [...on.from, on.to, pathname] : [pathname],
  to,
});

/** Where the user is, or already on the way to. */
export const getCurrentPath = (pathname: string, on: Destination | null) =>
  // Any other path is where it led in the end, such as after a redirect.
  on?.from.includes(pathname) ? on.to : pathname;

/**
 * Call it when the user goes to another view. The path only changes once React shows
 * that, which waits for the server and for the transition of the view before. So
 * `useCurrentPath()` says at once where it leads, and that transition ends.
 */
export function startNavigation(href: string) {
  const { origin, pathname } = window.location;
  setDestination(goOn(destination, pathname, new URL(href, origin).pathname));
  // Older browsers do not have it, and wait until it is over.
  (
    document as { activeViewTransition?: ViewTransition | null }
  ).activeViewTransition?.skipTransition();
}

/** Call it with each new path. Without one, the user went somewhere else, such as back. */
export function endNavigation(pathname?: string) {
  if (
    pathname === undefined ||
    pathname === destination?.to ||
    !destination?.from.includes(pathname)
  ) {
    setDestination(null);
  }
}

/** The path for what shows where the user is, such as the mark in the sidebar. */
export function useCurrentPath(): string {
  const on = useSyncExternalStore(
    subscribe,
    () => destination,
    () => null,
  );
  return getCurrentPath(usePathname(), on);
}
