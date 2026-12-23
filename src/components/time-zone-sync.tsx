"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { TIME_ZONE_COOKIE } from "@/lib/today";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/** Stores the browser's time zone so the server knows which day "today" is. */
export function TimeZoneSync({ current }: { current: string | undefined }) {
  const router = useRouter();

  useEffect(() => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    if (timeZone && timeZone !== current) {
      document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; samesite=lax`;
      router.refresh();
    }
  }, [current, router]);

  return null;
}
