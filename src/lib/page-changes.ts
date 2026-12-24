import { useEffect } from "react";
import { useRouter } from "next/navigation";

const CHANNEL = "stratum-pages";

type Message = { id: string; from: string };

// Identifies this tab, which also receives its own messages.
let tab: string | undefined;
let sender: BroadcastChannel | undefined;

/** Tells the other tabs of this browser that a page has changed. */
export function announcePageChange(id: string): void {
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
