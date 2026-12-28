import { parseDueDate } from "@/lib/dates/due-date";
import { addMonths } from "@/lib/dates/month";
import { addDays } from "@/lib/dates/week";

const MONTHS = 12;

const getLastDay = (month: string) => addDays(`${addMonths(month, 1)}-01`, -1);

/** The months of a year, each with its days. */
export const getYearMonths = (
  year: string,
): { month: string; days: string[] }[] =>
  Array.from({ length: MONTHS }, (_, index) => {
    const month = addMonths(`${year}-01`, index);
    return {
      month,
      days: Array.from(
        { length: Number(getLastDay(month).slice(8)) },
        (_, day) => addDays(`${month}-01`, day),
      ),
    };
  });

/**
 * The year in the address, or this one if that is none, or too close to the first or
 * last date there is to open all of its days.
 */
export function getShownYear(year: unknown, today: string): string {
  return typeof year === "string" &&
    [year, addYears(year, -1), addYears(year, 1)].every((year) =>
      parseDueDate(`${year}-01-01`),
    )
    ? year
    : today.slice(0, 4);
}

/** The address of a year. Without one, it is the current year. */
export function getYearHref(
  year: string,
  today: string,
): "/year" | `/year?year=${string}` {
  return today.startsWith(year) ? "/year" : `/year?year=${year}`;
}

export const addYears = (year: string, count: number): string =>
  String(Number(year) + count);

/** The same day of another month, or its last one if it is shorter. */
function toOtherMonth(date: string, count: number): string {
  const month = addMonths(date.slice(0, 7), count);
  const last = getLastDay(month);
  const day = `${month}-${date.slice(8)}`;
  return day > last ? last : day;
}

/**
 * Where an arrow key leads from a day: the months are next to each other, with their days
 * below each other. Returns null for another key, and at the end of the year.
 */
export function getNextDay(date: string, key: string): string | null {
  const next =
    key === "ArrowUp"
      ? addDays(date, -1)
      : key === "ArrowDown"
        ? addDays(date, 1)
        : key === "ArrowLeft"
          ? toOtherMonth(date, -1)
          : key === "ArrowRight"
            ? toOtherMonth(date, 1)
            : null;
  return next?.startsWith(date.slice(0, 4)) ? next : null;
}

/** How many tasks there are on a day. */
export type DayCounts = { open: number; done: number };
