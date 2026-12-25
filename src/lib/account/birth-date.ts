import { parseDate } from "@/lib/dates/due-date";
import { toDateString } from "@/lib/dates/today";

/** Long enough ago for everyone. */
export const FIRST_BIRTH_DATE = "1900-01-01";

/** Returns a calendar date (YYYY-MM-DD) on which someone can be born, or null. */
export function parseBirthDate(value: unknown, today: string): string | null {
  const date = parseDate(value);
  return date && date >= FIRST_BIRTH_DATE && date <= today ? date : null;
}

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
