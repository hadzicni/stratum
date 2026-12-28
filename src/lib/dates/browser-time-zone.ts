import { resolveTimeZone, TIME_ZONE_COOKIE } from "@/lib/dates/today";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

export const getBrowserTimeZone = (): string =>
  resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** Tells the server the time zone, on which day it is and how it writes a time. */
export function storeTimeZone(): void {
  document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(getBrowserTimeZone())}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; samesite=lax`;
}
