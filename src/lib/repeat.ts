export const REPEATS = ["daily", "weekly", "monthly", "yearly"] as const;

export type Repeat = (typeof REPEATS)[number];

export const REPEAT_LABELS: Record<Repeat, string> = {
  daily: "Every day",
  weekly: "Every week",
  monthly: "Every month",
  yearly: "Every year",
};

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the first date after `after` in the series that starts on `start`.
 * Counting from the start keeps the day: January 31, February 28, March 31.
 */
export function nextDueDate(
  repeat: Repeat,
  start: string,
  after: string,
): string {
  return getDate(repeat, start, countUntil(repeat, start, after) + 1);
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
  const original = getDate(repeat, start, countUntil(repeat, start, from));
  const sameSeries =
    nextDueDate(repeat, original, original) ===
    nextDueDate(repeat, start, original);
  return to < original && sameSeries ? original : start;
}

/** Counts the dates after the start of a series up to `last`. */
function countUntil(repeat: Repeat, start: string, last: string): number {
  const from = new Date(`${start}T00:00:00Z`);
  const to = new Date(`${last}T00:00:00Z`);
  if (repeat === "daily" || repeat === "weekly") {
    const step = (repeat === "daily" ? 1 : 7) * DAY_IN_MS;
    return Math.max(Math.floor((to.getTime() - from.getTime()) / step), 0);
  }
  const months =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 +
    to.getUTCMonth() -
    from.getUTCMonth();
  const count = Math.floor(months / (repeat === "monthly" ? 1 : 12));
  return Math.max(getDate(repeat, start, count) > last ? count - 1 : count, 0);
}

/** Returns a date of a series, counted from 0 for its start. */
function getDate(repeat: Repeat, start: string, count: number): string {
  const first = new Date(`${start}T00:00:00Z`);
  if (repeat === "daily" || repeat === "weekly") {
    const step = (repeat === "daily" ? 1 : 7) * DAY_IN_MS;
    return toDate(new Date(first.getTime() + count * step));
  }
  return toDate(addMonths(first, count * (repeat === "monthly" ? 1 : 12)));
}

const toDate = (date: Date) => date.toISOString().slice(0, 10);

/** Adds months, using the last day of a month that is too short. */
function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}
