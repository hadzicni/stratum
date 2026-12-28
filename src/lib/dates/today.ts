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

/** Whether a day has 24 hours, or twice 12. */
export type Clock = "24h" | "12h";

/** Writes a time such as "19:16" for a clock, on that of twelve hours as "7:16 PM". */
export function writeTime(time: string, clock: Clock): string {
  if (clock === "24h") {
    return time;
  }
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}${time.slice(2)} ${hour < 12 ? "AM" : "PM"}`;
}

/** Formats the time of an instant in a time zone, such as "19:16" or "7:16 PM". */
export const formatTime = (
  instant: Date,
  timeZone: string,
  clock: Clock,
): string =>
  writeTime(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(instant),
    clock,
  );
