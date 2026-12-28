"use client";

import { createContext, use, type ReactNode } from "react";

import {
  parseSettings,
  toDatePreferences,
  type DatePreferences,
} from "@/lib/settings";

const DEFAULTS = toDatePreferences(parseSettings({}));

const DatePreferencesContext = createContext<Promise<DatePreferences> | null>(
  null,
);

/** Tells every view how this device writes dates, which only the request says. */
export const DatePreferencesProvider = ({
  preferences,
  children,
}: {
  preferences: Promise<DatePreferences>;
  children: ReactNode;
}) => (
  <DatePreferencesContext value={preferences}>
    {children}
  </DatePreferencesContext>
);

/**
 * With what a week starts, and whether a day has 24 hours or twice 12. Before the user
 * signed in, there are no settings yet.
 */
export function useDatePreferences(): DatePreferences {
  const preferences = use(DatePreferencesContext);
  return preferences ? use(preferences) : DEFAULTS;
}
