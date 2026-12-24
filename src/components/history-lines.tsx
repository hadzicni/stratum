"use client";

import type { ComponentProps } from "react";

import { describeHistory, type History } from "@/lib/history";
import { useLastEdit } from "@/lib/page-changes";
import { getBrowserTimeZone } from "@/lib/use-browser-today";

/**
 * Says when something was created and last edited. What does not only open in the browser
 * needs the time zone that the server used.
 */
export const HistoryLines = ({
  today,
  timeZone = getBrowserTimeZone(),
  ...history
}: History & { today: string; timeZone?: string }) =>
  describeHistory(history, today, timeZone).map((line) => (
    <span key={line}>{line}</span>
  ));

/** The same for a page, which changes while the user types. */
export function PageHistoryLines({
  id,
  editedAt,
  ...props
}: ComponentProps<typeof HistoryLines> & { id: string }) {
  return <HistoryLines {...props} editedAt={useLastEdit(id, editedAt)} />;
}
