import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

const CHANNEL = "stratum-pages";

type Message = { id: string; from: string };

// Identifies this tab, which also receives its own messages.
let tab: string | undefined;
let sender: BroadcastChannel | undefined;

/** When this tab last saved a page. Saving the text does not load the page anew. */
const saves = new Map<string, Date>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** When this tab last saved the text or title of a page, if it did. */
export const useLastSave = (id: string): Date | undefined =>
  useSyncExternalStore(
    subscribe,
    () => saves.get(id),
    () => undefined,
  );

/** The time of the last edit, given the one that the page was loaded with. */
export function useLastEdit(id: string, loaded: Date): Date {
  const saved = useLastSave(id);
  return saved && saved > loaded ? saved : loaded;
}

/** Remembers that a page was saved, and tells the other tabs of this browser. */
export function announcePageChange(id: string): void {
  saves.set(id, new Date());
  listeners.forEach((listener) => listener());
  tab ??= crypto.randomUUID();
  sender ??= new BroadcastChannel(CHANNEL);
  sender.postMessage({ id, from: tab } satisfies Message);
}

/**
 * Loads a page again when another tab changed it, and when this tab comes back
 * into view, because it may have changed on another device.
 */
export function useRefreshOnPageChange(id: string): void {
  const router = useRouter();

  useEffect(() => {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.id === id && data.from !== tab) {
        router.refresh();
      }
    };
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      channel.close();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [id, router]);
}
