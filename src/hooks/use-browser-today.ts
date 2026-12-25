import { useSyncExternalStore } from "react";

import { resolveTimeZone, toDateString } from "@/lib/dates/today";

const nothingToSubscribe = () => () => {};

export const getBrowserTimeZone = (): string =>
  resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);

const readToday = () => toDateString(new Date(), getBrowserTimeZone());

/**
 * Today where the browser is, for a page that is the same for everyone. Unknown until
 * the browser says it.
 */
export const useBrowserToday = (): string | undefined =>
  useSyncExternalStore(nothingToSubscribe, readToday, () => undefined);
