"use server";

import { cookies } from "next/headers";

import { requireUser } from "@/lib/auth/session";
import {
  CLOCK_COOKIE,
  DENSITY_COOKIE,
  FIRST_DAY_COOKIE,
  GROUP_COOKIE,
  parseArrangement,
  parseSettings,
  parseSidebar,
  SETTINGS_MAX_AGE,
  SIDEBAR_COOKIE,
  SORT_COOKIE,
  START_COOKIE,
  type Settings,
  type SidebarWidth,
} from "@/lib/settings";
import type { Arrangement } from "@/lib/tasks/arrangement";

const cookieOptions = {
  maxAge: SETTINGS_MAX_AGE,
  sameSite: "lax",
  path: "/",
} as const;

/** Saves the settings of this device. */
export async function saveSettingsAction(input: Settings): Promise<void> {
  await requireUser();
  const { density, start, firstDay, clock } = parseSettings(Object(input));
  const cookieStore = await cookies();
  // Set by the server, because Safari deletes those of scripts after a week.
  cookieStore.set(DENSITY_COOKIE, density, cookieOptions);
  cookieStore.set(START_COOKIE, start, cookieOptions);
  cookieStore.set(FIRST_DAY_COOKIE, firstDay, cookieOptions);
  cookieStore.set(CLOCK_COOKIE, clock, cookieOptions);
}

/** Remembers on this device how the cards of a board are arranged. */
export async function saveArrangementAction(input: Arrangement): Promise<void> {
  await requireUser();
  const { sort, group } = parseArrangement(Object(input));
  const cookieStore = await cookies();
  cookieStore.set(SORT_COOKIE, sort, cookieOptions);
  cookieStore.set(GROUP_COOKIE, group, cookieOptions);
}

/** Remembers on this device whether the sidebar is collapsed. */
export async function saveSidebarAction(width: SidebarWidth): Promise<void> {
  await requireUser();
  (await cookies()).set(SIDEBAR_COOKIE, parseSidebar(width), cookieOptions);
}
