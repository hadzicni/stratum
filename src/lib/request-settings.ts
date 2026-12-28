import { cookies } from "next/headers";

import {
  CLOCK_COOKIE,
  DENSITY_COOKIE,
  FIRST_DAY_COOKIE,
  parseSettings,
  START_COOKIE,
  toDatePreferences,
  type DatePreferences,
  type Settings,
} from "@/lib/settings";

/** Returns the settings of the device that asks. */
export async function getSettings(): Promise<Settings> {
  const cookieStore = await cookies();
  return parseSettings({
    density: cookieStore.get(DENSITY_COOKIE)?.value,
    start: cookieStore.get(START_COOKIE)?.value,
    firstDay: cookieStore.get(FIRST_DAY_COOKIE)?.value,
    clock: cookieStore.get(CLOCK_COOKIE)?.value,
  });
}

export const getDatePreferences = async (): Promise<DatePreferences> =>
  toDatePreferences(await getSettings());
