import { parseDueDate } from "./due-date";
import type { Repeat } from "./repeat";

export type QuickAdd = {
  title: string;
  dueDate: string;
  repeat: Repeat | null;
};

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const REPEAT_UNITS: Record<string, Repeat> = {
  day: "daily",
  week: "weekly",
  month: "monthly",
  year: "yearly",
};

const WEEKDAY = `(?<weekday>${WEEKDAYS.join("|")})`;
const MONTH =
  "(?<month>jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY = "(?<day>\\d{1,2})(?:st|nd|rd|th)?";
const YEAR = "(?:,? (?<year>\\d{4}))?";

type Groups = Record<string, string | undefined>;
type Match = { dueDate: string | null; repeat?: Repeat };

// Only phrases at the end count, so "Read Monday Magazine" stays a title.
const PHRASES: [string, (groups: Groups, today: string) => Match][] = [
  ["today", (_, today) => ({ dueDate: today })],
  ["tomorrow", (_, today) => ({ dueDate: addDays(today, 1) })],
  ["next week", (_, today) => ({ dueDate: addDays(today, 7) })],
  [
    "in (?<count>\\d{1,3}) (?<unit>day|week)s?",
    ({ count, unit }, today) => ({
      dueDate: addDays(today, Number(count) * (unit === "week" ? 7 : 1)),
    }),
  ],
  [
    "every (?<unit>day|week|month|year)",
    ({ unit }, today) => ({ dueDate: today, repeat: REPEAT_UNITS[unit!] }),
  ],
  [
    `every ${WEEKDAY}`,
    ({ weekday }, today) => ({
      // Starts today if today is that weekday.
      dueDate: nextWeekday(weekday!, addDays(today, -1)),
      repeat: "weekly",
    }),
  ],
  [
    `(?:on |next )?${WEEKDAY}`,
    ({ weekday }, today) => ({ dueDate: nextWeekday(weekday!, today) }),
  ],
  [`(?:on )?${MONTH} ${DAY}${YEAR}`, toMonthDay],
  [`(?:on )?${DAY} ${MONTH}${YEAR}`, toMonthDay],
  [
    "(?:on )?(?<date>\\d{4}-\\d{2}-\\d{2})",
    ({ date }) => ({ dueDate: parseDueDate(date) }),
  ],
];

const PATTERNS = PHRASES.map(
  ([phrase, resolve]) =>
    [new RegExp(`^(?<title>.*?\\S) ${phrase}$`, "i"), resolve] as const,
);

/** Finds a due date or repetition at the end of a task, or returns null. */
export function parseQuickAdd(text: string, today: string): QuickAdd | null {
  const input = text.trim().replace(/\s+/g, " ");
  for (const [pattern, resolve] of PATTERNS) {
    const groups = pattern.exec(input)?.groups;
    if (!groups) {
      continue;
    }
    const { title, ...values } = groups;
    const lowerCase = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value?.toLowerCase()]),
    );
    const { dueDate, repeat = null } = resolve(lowerCase, today);
    if (dueDate) {
      return { title, dueDate, repeat };
    }
  }
  return null;
}

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

/** Returns the first such weekday after `date`. */
function nextWeekday(weekday: string, date: string): string {
  const current = new Date(`${date}T00:00:00Z`).getUTCDay();
  const days = (WEEKDAYS.indexOf(weekday) - current + 7) % 7;
  return addDays(date, days || 7);
}

/** Without a year, returns the next time the day comes up. */
function toMonthDay({ month, day, year }: Groups, today: string): Match {
  const monthNumber = MONTHS.indexOf(month!.slice(0, 3)) + 1;
  const monthDay = `${String(monthNumber).padStart(2, "0")}-${day!.padStart(2, "0")}`;
  if (year) {
    return { dueDate: parseDueDate(`${year}-${monthDay}`) };
  }
  const thisYear = Number(today.slice(0, 4));
  const candidates = [thisYear, thisYear + 1].map((candidate) =>
    parseDueDate(`${candidate}-${monthDay}`),
  );
  return {
    dueDate: candidates.find((date) => date !== null && date >= today) ?? null,
  };
}
