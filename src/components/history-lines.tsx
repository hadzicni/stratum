"use client";

import { describeHistory, type History } from "@/lib/history";
import { getBrowserTimeZone } from "@/lib/use-browser-today";

/**
 * Says when something was created and last edited. Only for what opens in the browser,
 * since the server does not know its time zone for sure.
 */
export const HistoryLines = ({
  today,
  ...history
}: History & { today: string }) =>
  describeHistory(history, today, getBrowserTimeZone()).map((line) => (
    <span key={line}>{line}</span>
  ));
