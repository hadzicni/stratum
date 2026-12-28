"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  getBrowserTimeZone,
  storeTimeZone,
} from "@/lib/dates/browser-time-zone";
import { toDateString } from "@/lib/dates/today";

type DateSyncProps = {
  /** The date and time zone the server rendered the page with. */
  today: string;
  timeZone: string | undefined;
};

/** Keeps the server's idea of "today" in line with the browser. */
export function DateSync({ today, timeZone }: DateSyncProps) {
  const router = useRouter();

  useEffect(() => {
    // Renders the view again on a new day and after a journey, also when the user returns
    // to the tab later.
    function sync() {
      if (document.visibilityState !== "visible") {
        return;
      }
      const current = getBrowserTimeZone();
      if (current !== timeZone) {
        storeTimeZone();
        router.refresh();
      } else if (toDateString(new Date(), current) !== today) {
        router.refresh();
      }
    }
    sync();
    const midnight = new Date();
    midnight.setHours(24, 0, 1, 0);
    const timer = setTimeout(sync, midnight.getTime() - Date.now());
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
    };
  }, [today, timeZone, router]);

  return null;
}
