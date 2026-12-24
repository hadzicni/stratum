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
  const first = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${after}T00:00:00Z`);

  if (repeat === "daily" || repeat === "weekly") {
    const step = (repeat === "daily" ? 1 : 7) * DAY_IN_MS;
    const count = Math.floor((last.getTime() - first.getTime()) / step) + 1;
    return toDate(new Date(first.getTime() + Math.max(count, 1) * step));
  }

  const step = repeat === "monthly" ? 1 : 12;
  const months =
    (last.getUTCFullYear() - first.getUTCFullYear()) * 12 +
    last.getUTCMonth() -
    first.getUTCMonth();
  let count = Math.max(Math.floor(months / step), 1);
  while (addMonths(first, count * step) <= last) {
    count += 1;
  }
  return toDate(addMonths(first, count * step));
}

const toDate = (date: Date) => date.toISOString().slice(0, 10);

/** Adds months, using the last day of a month that is too short. */
function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}
