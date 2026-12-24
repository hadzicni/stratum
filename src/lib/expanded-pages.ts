import { useCallback, useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "expanded-pages";
const listeners = new Set<() => void>();
// Used instead where the browser does not allow storage.
let fallback = "";

function read(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return fallback;
  }
}

function write(ids: Iterable<string>) {
  fallback = [...ids].join(",");
  try {
    localStorage.setItem(STORAGE_KEY, fallback);
  } catch {
    // The value lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Remembers in this browser which pages are expanded in the sidebar. */
export function useExpandedPages() {
  const stored = useSyncExternalStore(subscribe, read, () => "");
  const expanded = useMemo(
    () => new Set(stored.split(",").filter(Boolean)),
    [stored],
  );
  const setExpanded = useCallback((ids: string[], open: boolean) => {
    const current = new Set(read().split(",").filter(Boolean));
    const before = current.size;
    ids.forEach((id) => (open ? current.add(id) : current.delete(id)));
    if (current.size !== before) {
      write(current);
    }
  }, []);
  return { expanded, setExpanded };
}
