import { useEffect, useMemo, useSyncExternalStore } from "react";

import { createStoredIds, parseIds } from "@/lib/stored-ids";

const MAX_RECENT = 40;
const store = createStoredIds("recent-pages");

/**
 * Remembers in this browser what the user opened or chose: the ID of a page, list or
 * task, or the name of a view or command.
 */
export function rememberRecent(id: string) {
  const others = parseIds(store.read()).filter((other) => other !== id);
  store.write([id, ...others].slice(0, MAX_RECENT));
}

/** Whether this browser remembers anything, so the app has been used in it. */
export const hasRecent = () => store.read() !== "";

/** Remembers what is open now, and returns everything recent, the latest first. */
export function useRecent(currentId: string | undefined): string[] {
  const stored = useSyncExternalStore(store.subscribe, store.read, () => "");

  useEffect(() => {
    if (currentId) {
      rememberRecent(currentId);
    }
  }, [currentId]);

  return useMemo(() => parseIds(stored), [stored]);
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
