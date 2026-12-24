import { parseDate } from "@/lib/due-date";
import { toDateString } from "@/lib/today";

/** Long enough ago for everyone. */
export const FIRST_BIRTH_DATE = "1900-01-01";

/** Returns a calendar date (YYYY-MM-DD) on which someone can be born, or null. */
export function parseBirthDate(value: unknown, today: string): string | null {
  const date = parseDate(value);
  return date && date >= FIRST_BIRTH_DATE && date <= today ? date : null;
}

/** Formats a date of birth, such as "May 17, 1990". */
export const formatBirthDate = (date: string): string =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    dateStyle: "long",
  }).format(new Date(`${date}T00:00:00Z`));

/** Checks what Better Auth is sent, which does not know the time zone of the user. */
export const birthDateSchema = {
  "~standard": {
    version: 1,
    vendor: "stratum",
    validate(value: unknown) {
      // Where each day starts first.
      const today = toDateString(new Date(), "Pacific/Kiritimati");
      const date = parseBirthDate(value, today);
      return date === null && value !== null
        ? { issues: [{ message: "Invalid date of birth" }] }
        : { value: date };
    },
  },
} as const;
