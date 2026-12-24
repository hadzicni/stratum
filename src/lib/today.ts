export const TIME_ZONE_COOKIE = "time-zone";

const FALLBACK_TIME_ZONE = "UTC";

/** Returns the given time zone if it is valid, otherwise UTC. */
export function resolveTimeZone(value: string | undefined): string {
  if (!value) {
    return FALLBACK_TIME_ZONE;
  }
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: value,
    }).resolvedOptions().timeZone;
  } catch {
    return FALLBACK_TIME_ZONE;
  }
}

/** Returns the calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function toDateString(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Formats the time of an instant in a time zone, such as "19:16". */
export const formatTime = (instant: Date, timeZone: string): string =>
  new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(instant);
