"use client";

import { formatMoment } from "@/lib/due-date";
import { getBrowserTimeZone } from "@/lib/use-browser-today";

/**
 * Says when something was last edited. Only for what opens in the browser, since the
 * server does not know its time zone for sure.
 */
export const LastEdit = ({ at, today }: { at: Date; today: string }) => (
  <>Edited {formatMoment(at, today, getBrowserTimeZone())}</>
);
