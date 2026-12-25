import { useEffect, useState, useSyncExternalStore } from "react";

import { Autosave, type SaveOutcome } from "@/lib/autosave";

/**
 * Creates an autosave that also saves when the user leaves, and warns before
 * the browser closes a page with unsaved changes.
 */
export function useAutosave<T>(save: (value: T) => Promise<SaveOutcome>) {
  const [autosave] = useState(() => new Autosave<T>(save));
  const status = useSyncExternalStore(
    autosave.subscribe,
    autosave.getStatus,
    () => "saved" as const,
  );

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!autosave.clean) {
        autosave.flush();
        event.preventDefault();
      }
    }
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        autosave.flush();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      // Also runs when Next.js hides the page after a navigation.
      autosave.flush();
    };
  }, [autosave]);

  return { autosave, status };
}
