import { addDays, getWeekday, getWeekdays, MONDAY } from "@/lib/dates/week";

export const REPEAT_UNITS = ["daily", "weekly", "monthly", "yearly"] as const;

export type RepeatUnit = (typeof REPEAT_UNITS)[number];

/**
 * How a task repeats, as it is stored: the unit, then how many of them lie in between,
 * then the weekdays from 0 for Sunday, or that it is the last day of the month. Such as
 * "weekly", "monthly:3", "weekly:2:1,4" or "monthly:1:last". What is not said comes from
 * the date of the task, so "weekly" is every week on its weekday.
 */
export type Repeat = RepeatUnit | `${RepeatUnit}:${string}`;

export type RepeatRule = {
  unit: RepeatUnit;
  /** 2 for every other week. */
  every: number;
  /** From 0 for Sunday, starting with Monday. Empty for that of the date. */
  weekdays: number[];
  /** Whether it is the last day of the month, however long that is. */
  lastDay: boolean;
};

export const MAX_EVERY = 99;

/** Also checked by the database. */
export const REPEAT_PATTERN =
  "^((daily|weekly|monthly|yearly)(:([2-9]|[1-9][0-9]))?|weekly:[1-9][0-9]?:[0-6](,[0-6]){1,6}|monthly:[1-9][0-9]?:last)$";

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/**
 * A rule is the same on all devices, whatever a week starts with on one of them. So its
 * weekdays are stored in this order, and its weeks are counted from Monday on.
 */
const WEEKDAYS = getWeekdays(MONDAY);

export const WORKDAYS = [1, 2, 3, 4, 5];
export const EVERY_WORKDAY = toRepeat({ unit: "weekly", weekdays: WORKDAYS });

/** Writes a rule in the one way it is stored, so that equal ones are the same text. */
export function toRepeat({
  unit,
  every = 1,
  weekdays = [],
  lastDay = false,
}: Partial<RepeatRule> & { unit: RepeatUnit }): Repeat {
  const days =
    unit === "weekly" ? WEEKDAYS.filter((day) => weekdays.includes(day)) : [];
  if (days.length > 1) {
    return `${unit}:${every}:${days.join(",")}`;
  }
  if (unit === "monthly" && lastDay) {
    return `${unit}:${every}:last`;
  }
  return every > 1 ? `${unit}:${every}` : unit;
}

export function readRepeat(repeat: Repeat): RepeatRule {
  const [unit, every = "1", on = ""] = repeat.split(":");
  return {
    unit: unit as RepeatUnit,
    every: Number(every),
    weekdays: unit === "weekly" && on ? on.split(",").map(Number) : [],
    lastDay: on === "last",
  };
}

/** Returns a repetition sent by a client, or null if there is no such one. */
export function parseRepeat(value: unknown): Repeat | null {
  if (typeof value !== "string" || !new RegExp(REPEAT_PATTERN).test(value)) {
    return null;
  }
  // Leaves out weekdays that are there twice or in another order.
  const repeat = value as Repeat;
  return toRepeat(readRepeat(repeat)) === repeat ? repeat : null;
}

const UNIT_NAMES: Record<RepeatUnit, string> = {
  daily: "day",
  weekly: "week",
  monthly: "month",
  yearly: "year",
};

/** Names a number of units, such as "week" or "weeks". */
export const getUnitName = (unit: RepeatUnit, every: number) =>
  `${UNIT_NAMES[unit]}${every > 1 ? "s" : ""}`;

/** Such as "Every 2 weeks on Mon and Thu". */
export function getRepeatLabel(repeat: Repeat): string {
  const { unit, every, weekdays, lastDay } = readRepeat(repeat);
  if (repeat === EVERY_WORKDAY) {
    return "Every weekday";
  }
  const units = `Every ${every > 1 ? `${every} ` : ""}${getUnitName(unit, every)}`;
  if (lastDay) {
    return `${units} on the last day`;
  }
  if (weekdays.length === 0) {
    return units;
  }
  const days = new Intl.ListFormat("en-GB").format(
    weekdays.map((day) => WEEKDAY_NAMES[day].slice(0, 3)),
  );
  return every > 1 ? `${units} on ${days}` : `Every ${days}`;
}

/** The label within a sentence. */
export const describeRepeat = (repeat: Repeat) =>
  getRepeatLabel(repeat).replace("Every", "every");

/** Returns the first date from `date` on that a rule allows a task to start on. */
export function getFirstDate(
  { weekdays, lastDay }: Pick<RepeatRule, "weekdays" | "lastDay">,
  date: string,
): string {
  if (lastDay) {
    const end = new Date(`${date}T00:00:00Z`);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    return end.toISOString().slice(0, 10);
  }
  return weekdays.length === 0
    ? date
    : (Array.from({ length: 7 }, (_, days) => addDays(date, days)).find((day) =>
        weekdays.includes(getWeekday(day)),
      ) ?? date);
}

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/** Days are counted from January 1, 1970, which was a Thursday. */
const toDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_IN_MS;
const fromDay = (day: number) => new Date(day * DAY_IN_MS);
const toDate = (day: number) => fromDay(day).toISOString().slice(0, 10);

/**
 * Returns the first date after `after` in the series that starts on `start`.
 * Counting from the start keeps the day: January 31, February 28, March 31.
 */
export function nextDueDate(
  repeat: Repeat,
  start: string,
  after: string,
): string {
  const isDue = getSeries(repeat, start);
  let day = Math.max(toDay(after), toDay(start)) + 1;
  while (!isDue(day)) {
    day++;
  }
  return toDate(day);
}

/**
 * Returns the start of the series after moving one of its tasks. The others stay
 * where they are, but a task done early should not come back on its old date.
 */
export function getStartAfterMove(
  repeat: Repeat,
  start: string,
  from: string,
  to: string,
): string {
  const isDue = getSeries(repeat, start);
  // The date that the task had in the series. It may have been moved before.
  let day = Math.max(toDay(from), toDay(start));
  while (day > toDay(start) && !isDue(day)) {
    day--;
  }
  const original = toDate(day);
  const sameSeries =
    nextDueDate(repeat, original, original) ===
    nextDueDate(repeat, start, original);
  return to < original && sameSeries ? original : start;
}

/** Returns what says whether a day after the start belongs to the series. */
function getSeries(repeat: Repeat, start: string): (day: number) => boolean {
  const { unit, every, weekdays, lastDay } = readRepeat(repeat);
  const firstDay = toDay(start);
  const first = fromDay(firstDay);
  if (unit === "daily") {
    return (day) => (day - firstDay) % every === 0;
  }
  if (unit === "weekly") {
    const days = weekdays.length > 0 ? weekdays : [first.getUTCDay()];
    // The weeks that count are those from Monday on, not seven days from the start.
    const getWeekNumber = (day: number) => Math.floor((day + 4 - MONDAY) / 7);
    return (day) =>
      (getWeekNumber(day) - getWeekNumber(firstDay)) % every === 0 &&
      days.includes(fromDay(day).getUTCDay());
  }
  const getMonthNumber = (date: Date) =>
    date.getUTCFullYear() * 12 + date.getUTCMonth();
  const months = every * (unit === "yearly" ? 12 : 1);
  return (day) => {
    const date = fromDay(day);
    // The last day stands in for one that a shorter month does not have.
    const isLast = fromDay(day + 1).getUTCDate() === 1;
    return (
      (getMonthNumber(date) - getMonthNumber(first)) % months === 0 &&
      (lastDay
        ? isLast
        : date.getUTCDate() === first.getUTCDate() ||
          (isLast && date.getUTCDate() < first.getUTCDate()))
    );
  };
}
