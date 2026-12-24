import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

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

const CHANNEL = "stratum-pages";

/**
 * Tells other tabs that a page has changed, and calls `onChange` when another
 * tab changed it or when this one comes back into view.
 */
export function usePageChanges(id: string, onChange: () => void) {
  const handleChange = useEffectEvent(onChange);
  const channel = useRef<BroadcastChannel>(undefined);

  useEffect(() => {
    const current = new BroadcastChannel(CHANNEL);
    channel.current = current;
    current.onmessage = ({ data }) => {
      if (data === id) {
        handleChange();
      }
    };
    return () => {
      channel.current = undefined;
      current.close();
    };
  }, [id]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        handleChange();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  return () => channel.current?.postMessage(id);
}
