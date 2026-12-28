"use client";

import type { ComponentProps } from "react";

import { useDatePreferences } from "@/components/shared/date-preferences";
import { useWordCount } from "@/hooks/use-word-count";
import { getBrowserTimeZone } from "@/lib/dates/browser-time-zone";
import { describeHistory, type History } from "@/lib/history";
import { useLastEdit } from "@/lib/pages/page-changes";
import { describeLength } from "@/lib/pages/page-length";

/**
 * Says when something was created and last edited. What does not only open in the browser
 * needs the time zone that the server used.
 */
export function HistoryLines({
  today,
  timeZone = getBrowserTimeZone(),
  ...history
}: History & { today: string; timeZone?: string }) {
  const { clock } = useDatePreferences();
  return describeHistory(history, today, timeZone, clock).map((line) => (
    <span key={line}>{line}</span>
  ));
}

/** The same for a page, which changes while the user types. */
export function PageHistoryLines({
  id,
  editedAt,
  ...props
}: ComponentProps<typeof HistoryLines> & { id: string }) {
  return <HistoryLines {...props} editedAt={useLastEdit(id, editedAt)} />;
}

/** Says how long a page is, also while the user types. */
export function PageLengthLine({ id, words }: { id: string; words: number }) {
  const count = useWordCount(id, words);
  return count > 0 && <span>{describeLength(count)}</span>;
}
