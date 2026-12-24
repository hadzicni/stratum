import { parseDate } from "@/lib/due-date";

/** Long enough ago for everyone, and late enough to notice a year that is half typed. */
export const FIRST_BIRTH_DATE = "1900-01-01";

/** Returns a calendar date (YYYY-MM-DD) on which someone can be born, or null. */
export function parseBirthDate(value: unknown, today: string): string | null {
  const date = parseDate(value);
  return date && date >= FIRST_BIRTH_DATE && date <= today ? date : null;
}
