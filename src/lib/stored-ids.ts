/** Keeps a list of IDs in this browser, for `useSyncExternalStore`. */
export function createStoredIds(key: string) {
  const listeners = new Set<() => void>();
  // Used instead where the browser does not allow storage.
  let fallback = "";

  /** Returns the IDs as text, so that unchanged lists are equal. */
  function read(): string {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return fallback;
    }
  }

  return {
    read,
    write(ids: Iterable<string>) {
      fallback = [...ids].join(",");
      try {
        localStorage.setItem(key, fallback);
      } catch {
        // The value lasts until the page is reloaded.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const parseIds = (stored: string) => stored.split(",").filter(Boolean);
