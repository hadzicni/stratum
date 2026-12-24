import { useEffect, useMemo, useSyncExternalStore } from "react";

import { createStoredIds, parseIds } from "@/lib/stored-ids";

const MAX_RECENT = 12;
const store = createStoredIds("recent-pages");

/**
 * Remembers in this browser which pages were opened, and returns their IDs, the
 * latest first.
 */
export function useRecentPages(currentId: string | undefined): string[] {
  const stored = useSyncExternalStore(store.subscribe, store.read, () => "");

  useEffect(() => {
    if (currentId) {
      const others = parseIds(store.read()).filter((id) => id !== currentId);
      store.write([currentId, ...others].slice(0, MAX_RECENT));
    }
  }, [currentId]);

  return useMemo(() => parseIds(stored), [stored]);
}
