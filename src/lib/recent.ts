import { useEffect, useSyncExternalStore } from "react";

import { MAX_RECENT } from "@/lib/recent-item";

const NONE: string[] = [];

// The server has the list, and this is what the tab knows of it.
let recent = NONE;
/** What the server may not have yet, the latest first. */
let unsaved = NONE;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function show(ids: string[]) {
  recent = [...new Set(ids)].slice(0, MAX_RECENT);
  listeners.forEach((listener) => listener());
}

/**
 * Remembers what the user opened or chose, on all devices: the ID of a page, list or
 * task, or the name of a view or command.
 */
export function rememberRecent(id: string) {
  if (recent[0] === id) {
    return;
  }
  unsaved = [id, ...unsaved.filter((other) => other !== id)];
  show([id, ...recent]);
  void save(id);
}

async function save(id: string) {
  try {
    await fetch("/api/recent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id),
      // Also arrives if the page is left right away.
      keepalive: true,
    });
  } catch {
    // Not worth a message: only the order in the menus depends on it.
  }
  unsaved = unsaved.filter((other) => other !== id);
}

/** What is recent, the latest first. */
export const getRecent = () => recent;

/** Takes over the list of the server. */
export function receiveRecent(ids: string[]) {
  show([...unsaved, ...ids]);
}

/** Remembers what is open now, and returns everything recent, the latest first. */
export function useRecent(currentId: string | undefined): string[] {
  const ids = useSyncExternalStore(subscribe, getRecent, () => NONE);

  useEffect(() => {
    if (currentId) {
      rememberRecent(currentId);
    }
  }, [currentId]);

  return ids;
}

/** Puts what is recent first, and leaves the order of the rest as it is. */
export function sortByRecent<T>(
  items: readonly T[],
  recentIds: string[],
  getId: (item: T) => string,
): T[] {
  const rank = (item: T) => {
    const index = recentIds.indexOf(getId(item));
    return index === -1 ? Infinity : index;
  };
  return items
    .map((item) => ({ item, rank: rank(item) }))
    .sort((a, b) => (a.rank === b.rank ? 0 : a.rank - b.rank))
    .map(({ item }) => item);
}
