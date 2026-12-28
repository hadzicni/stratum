import {
  formatTime,
  toDateString,
  writeTime,
  type Clock,
} from "@/lib/dates/today";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

/** Returns a calendar date (YYYY-MM-DD) that exists, or null. */
export function parseDate(value: unknown): string | null {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00Z`);
  // Date turns days that do not exist, such as February 30, into other days.
  const exists =
    !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  return exists ? value : null;
}

/**
 * Returns a calendar date (YYYY-MM-DD) from the year 2000 on, or null. It ends early
 * enough to count on from the last one, since a year has four digits.
 */
export function parseDueDate(value: unknown): string | null {
  const date = parseDate(value);
  return date && date >= "2000-01-01" && date < "9000-01-01" ? date : null;
}

/** A time such as "14:30". PostgreSQL checks it too. */
export const TIME_PATTERN = "^([01][0-9]|2[0-3]):[0-5][0-9]$";

export const isDueTime = (value: unknown): value is string =>
  typeof value === "string" && new RegExp(TIME_PATTERN).test(value);

/** Names a part of a calendar date, such as its month. */
const namePart = (
  date: string,
  part: "weekday" | "month",
  width: "short" | "long",
): string =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", [part]: width }).format(
    new Date(`${date}T00:00:00Z`),
  );

/**
 * Writes a calendar date as everyone understands it: the day first, and the month as a
 * word. Put together here, since browsers do not agree on commas and short names.
 */
const writeDate = (
  date: string,
  width: "short" | "long",
  withYear: boolean,
): string =>
  [
    Number(date.slice(8)),
    namePart(date, "month", width),
    ...(withYear ? [date.slice(0, 4)] : []),
  ].join(" ");

const isSameYear = (date: string, other: string) =>
  date.slice(0, 4) === other.slice(0, 4);

/** Such as "Thu, 24 Dec", with the year only if it differs from today's. */
export const formatDueDate = (date: string, today: string): string =>
  `${namePart(date, "weekday", "short")}, ${formatShortDate(date, today)}`;

/** Such as "24 Dec", with the year only if it differs from today's. */
export const formatShortDate = (date: string, today: string): string =>
  writeDate(date, "short", !isSameYear(date, today));

/** Such as "Today", "Today, 14:30" or "Fri, 25 Dec, 14:30". */
export const formatDue = (
  { dueDate, dueTime }: { dueDate: string; dueTime: string | null },
  today: string,
  clock: Clock,
): string =>
  [
    dueDate === today ? "Today" : formatDueDate(dueDate, today),
    dueTime && writeTime(dueTime, clock),
  ]
    .filter(Boolean)
    .join(", ");

/** Such as "today at 19:16", "yesterday at 19:16" or "24 Dec at 19:16". */
export function formatMoment(
  instant: Date,
  today: string,
  timeZone: string,
  clock: Clock,
): string {
  const date = toDateString(instant, timeZone);
  const day =
    date === today
      ? "today"
      : isTomorrow(today, date)
        ? "yesterday"
        : formatShortDate(date, today);
  return `${day} at ${formatTime(instant, timeZone, clock)}`;
}

/** Such as "Thursday, 24 December". */
export const formatLongDate = (date: string): string =>
  `${namePart(date, "weekday", "long")}, ${writeDate(date, "long", false)}`;

/** Such as "24 December 2026". */
export const formatFullDate = (date: string): string =>
  writeDate(date, "long", true);

/** Such as "4 – 10 Jan" or "30 Nov – 6 Dec", with what both have in common once. */
export function formatDateRange(
  first: string,
  last: string,
  today: string,
): string {
  const start =
    first.slice(0, 7) === last.slice(0, 7)
      ? Number(first.slice(8))
      : writeDate(first, "short", !isSameYear(first, last));
  // Next to a year, the other one is needed too.
  const withYear = !isSameYear(first, last) || !isSameYear(last, today);
  return `${start} – ${writeDate(last, "short", withYear)}`;
}

/** Turns a calendar date into midnight of that day, for a date picker. */
export function toLocalDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Turns the day that a date picker returns back into a calendar date. */
export function fromLocalDate(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Splits a calendar date, such as "24", "Thursday", "December", "Thu, Dec". */
export function getDayParts(date: string, today: string) {
  const year = isSameYear(date, today) ? "" : ` ${date.slice(0, 4)}`;
  return {
    day: String(Number(date.slice(8))),
    weekday: namePart(date, "weekday", "long"),
    month: `${namePart(date, "month", "long")}${year}`,
    rest: `${namePart(date, "weekday", "short")}, ${namePart(date, "month", "short")}${year}`,
  };
}

export function isTomorrow(date: string, today: string): boolean {
  return Date.parse(date) - Date.parse(today) === DAY_IN_MS;
}

export function getAddedMessage(
  title: string,
  dueDate: string | null,
  today: string,
): string {
  const day =
    dueDate === today ? "today" : dueDate && formatDueDate(dueDate, today);
  return `Added "${title}"${day ? ` for ${day}` : ""}`;
}
