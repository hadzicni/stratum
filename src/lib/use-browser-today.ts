import { useSyncExternalStore } from "react";

import { resolveTimeZone, toDateString } from "@/lib/today";

const nothingToSubscribe = () => () => {};

const readToday = () =>
  toDateString(
    new Date(),
    resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone),
  );

/**
 * Today where the browser is, for a page that is the same for everyone. Unknown until
 * the browser says it.
 */
export const useBrowserToday = (): string | undefined =>
  useSyncExternalStore(nothingToSubscribe, readToday, () => undefined);
