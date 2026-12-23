"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { TIME_ZONE_COOKIE, toDateString } from "@/lib/today";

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
    // Reloads the tasks when the user returns to a tab from an earlier day.
    function handleVisibilityChange() {
      const current = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (
        document.visibilityState === "visible" &&
        toDateString(new Date(), current) !== today
      ) {
        router.refresh();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [today, router]);

  return null;
}
