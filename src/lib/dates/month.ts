import { parseDueDate } from "@/lib/dates/due-date";
import { addDays, getWeek } from "@/lib/dates/week";

const DAYS = 7;

/** The days of all weeks that a month such as "2026-12" is a part of. */
export function getMonthDays(month: string): string[] {
  const days = getWeek(`${month}-01`);
  while (days[days.length - 1].slice(0, 7) <= month) {
    days.push(...getWeek(addDays(days[days.length - 1], 1)));
  }
  // The last week may start with the next month.
  return days[days.length - DAYS].slice(0, 7) > month
    ? days.slice(0, -DAYS)
    : days;
}

/** The days of each weekday, from Monday to Sunday. */
export const toColumns = <T>(days: T[]): T[][] =>
  Array.from({ length: DAYS }, (_, weekday) =>
    days.filter((_, index) => index % DAYS === weekday),
  );

export function addMonths(month: string, count: number): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 7);
}

/**
 * The month in the address, or this one if that is none, or too close to the first
 * or last date there is.
 */
export function getShownMonth(month: unknown, today: string): string {
  return typeof month === "string" &&
    parseDueDate(`${month}-01`) &&
    getMonthDays(month).every((day) => parseDueDate(day))
    ? month
    : today.slice(0, 7);
}

/** The address of a month. Without one, it is the current month. */
export function getMonthHref(
  month: string,
  today: string,
): "/month" | `/month?month=${string}` {
  return today.startsWith(month) ? "/month" : `/month?month=${month}`;
}

/** Names a month, such as "December 2026". */
export const getMonthTitle = (month: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${month}-01T00:00:00Z`));
