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

/** Formats a calendar date, with the year only if it differs from today's. */
export function formatDueDate(date: string, today: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Formats a calendar date without its weekday, such as "Dec 24". */
export function formatShortDate(date: string, today: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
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
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(
      new Date(`${date}T00:00:00Z`),
    );
  const year = date.slice(0, 4);
  const yearSuffix = year === today.slice(0, 4) ? "" : ` ${year}`;
  return {
    day: format({ day: "numeric" }),
    weekday: format({ weekday: "long" }),
    month: `${format({ month: "long" })}${yearSuffix}`,
    rest: `${format({ weekday: "short" })}, ${format({ month: "short" })}${yearSuffix}`,
  };
}

export function isTomorrow(date: string, today: string): boolean {
  return Date.parse(date) - Date.parse(today) === DAY_IN_MS;
}

/** Formats a calendar date in full, such as "Thursday, December 24". */
export function formatLongDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function getAddedMessage(
  title: string,
  dueDate: string | null,
  today: string,
): string {
  const day =
    dueDate === today ? "today" : dueDate && formatDueDate(dueDate, today);
  return `Added "${title}" ${day ? `for ${day}` : "without a date"}`;
}
