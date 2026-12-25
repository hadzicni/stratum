"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { TIME_ZONE_COOKIE, toDateString } from "@/lib/dates/today";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

type DateSyncProps = {
  /** The date and time zone the server rendered the page with. */
  today: string;
  timeZone: string | undefined;
};

/** Keeps the server's idea of "today" in line with the browser. */
export function DateSync({ today, timeZone }: DateSyncProps) {
  const router = useRouter();

  useEffect(() => {
    const current = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (current && current !== timeZone) {
      document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(current)}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; samesite=lax`;
      router.refresh();
    }
  }, [timeZone, router]);

  useEffect(() => {
    // Reloads the tasks on a new day, also when the user returns to the tab later.
    function checkDay() {
      const current = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (
        document.visibilityState === "visible" &&
        toDateString(new Date(), current) !== today
      ) {
        router.refresh();
      }
    }
    const midnight = new Date();
    midnight.setHours(24, 0, 1, 0);
    const timer = setTimeout(checkDay, midnight.getTime() - Date.now());
    document.addEventListener("visibilitychange", checkDay);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkDay);
    };
  }, [today, router]);

  return null;
}
