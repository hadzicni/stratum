import { formatLongDate } from "@/lib/due-date";

/** The page of a day, as the week and the month show it. */
export type DayNote = {
  id: string;
  day: string;
  /** The start of its text, which is empty if it only has tasks. */
  excerpt: string;
};

/** Names the page of a day, such as "December 24, 2026". */
export const getDayNoteTitle = (day: string): string =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    dateStyle: "long",
  }).format(new Date(`${day}T00:00:00Z`));

export const getDayNoteLabel = (day: string): string =>
  `Note of ${formatLongDate(day)}`;
