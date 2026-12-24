import { useCallback, useMemo, useSyncExternalStore } from "react";

import { createStoredIds, parseIds } from "@/lib/stored-ids";

const store = createStoredIds("expanded-pages");

/** Remembers in this browser which pages are expanded in the sidebar. */
export function useExpandedPages() {
  const stored = useSyncExternalStore(store.subscribe, store.read, () => "");
  const expanded = useMemo(() => new Set(parseIds(stored)), [stored]);
  const setExpanded = useCallback((ids: string[], open: boolean) => {
    const current = new Set(parseIds(store.read()));
    const before = current.size;
    ids.forEach((id) => (open ? current.add(id) : current.delete(id)));
    if (current.size !== before) {
      store.write(current);
    }
  }, []);
  return { expanded, setExpanded };
}
