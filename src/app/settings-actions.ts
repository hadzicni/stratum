"use server";

import { cookies } from "next/headers";

import { requireUser } from "@/lib/session";
import {
  DENSITY_COOKIE,
  parseSettings,
  SETTINGS_MAX_AGE,
  START_COOKIE,
  type Settings,
} from "@/lib/settings";

/** Saves the settings of this device. */
export async function saveSettingsAction(input: Settings): Promise<void> {
  await requireUser();
  const { density, start } = parseSettings(Object(input));
  const cookieStore = await cookies();
  const options = {
    maxAge: SETTINGS_MAX_AGE,
    sameSite: "lax",
    path: "/",
  } as const;
  // Set by the server, because Safari deletes those of scripts after a week.
  cookieStore.set(DENSITY_COOKIE, density, options);
  cookieStore.set(START_COOKIE, start, options);
}
