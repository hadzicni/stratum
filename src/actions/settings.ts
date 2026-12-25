"use server";

import { cookies } from "next/headers";

import { requireUser } from "@/lib/auth/session";
import {
  DENSITY_COOKIE,
  parseSettings,
  parseSidebar,
  SETTINGS_MAX_AGE,
  SIDEBAR_COOKIE,
  START_COOKIE,
  type Settings,
  type SidebarWidth,
} from "@/lib/settings";

const cookieOptions = {
  maxAge: SETTINGS_MAX_AGE,
  sameSite: "lax",
  path: "/",
} as const;

/** Saves the settings of this device. */
export async function saveSettingsAction(input: Settings): Promise<void> {
  await requireUser();
  const { density, start } = parseSettings(Object(input));
  const cookieStore = await cookies();
  // Set by the server, because Safari deletes those of scripts after a week.
  cookieStore.set(DENSITY_COOKIE, density, cookieOptions);
  cookieStore.set(START_COOKIE, start, cookieOptions);
}

/** Remembers on this device whether the sidebar is collapsed. */
export async function saveSidebarAction(width: SidebarWidth): Promise<void> {
  await requireUser();
  (await cookies()).set(SIDEBAR_COOKIE, parseSidebar(width), cookieOptions);
}
