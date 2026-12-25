import { io } from "next/cache";
import { cookies } from "next/headers";

import {
  resolveTimeZone,
  TIME_ZONE_COOKIE,
  toDateString,
} from "@/lib/dates/today";

/** Returns today's date in the time zone of the user's browser. */
export async function getToday() {
  const cookieStore = await cookies();
  const storedTimeZone = cookieStore.get(TIME_ZONE_COOKIE)?.value;
  const timeZone = resolveTimeZone(storedTimeZone);
  // Keeps the current date out of prerendered output.
  await io();
  return {
    today: toDateString(new Date(), timeZone),
    timeZone,
    storedTimeZone,
  };
}
