import { parseDueDate } from "./due-date";
import {
  getFirstDate,
  toRepeat,
  type Repeat,
  type RepeatRule,
  type RepeatUnit,
  WORKDAYS,
} from "./repeat";
import { addDays } from "./week";

type NamedList = { id: string; name: string };

export type QuickAdd = {
  title: string;
  /** Null for "no date", and missing if the text does not say it. */
  dueDate?: string | null;
  repeat: Repeat | null;
  /** Missing if the text names no list. */
  listId?: string;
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
const UNITS: Record<string, RepeatUnit> = {
  day: "daily",
  week: "weekly",
  month: "monthly",
  year: "yearly",
};

const WEEKDAY = `(?<weekday>${WEEKDAYS.join("|")})`;
// After "every", short names cannot be mistaken for anything else.
const ANY_WEEKDAY =
  "(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)";
const SOME_WEEKDAYS = `(?<weekdays>${ANY_WEEKDAY}(?:(?:, | and |, and )${ANY_WEEKDAY})*)`;
const COUNT = "(?<count>\\d{1,2}|other)";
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
  // Before "every month", which it ends with.
  [
    "(?:(?:on )?the )?last day of (?:every|each) month",
    (_, today) =>
      toSeries({ unit: "monthly", lastDay: true }, undefined, today),
  ],
  [
    `every (?:${COUNT} )?(?<unit>day|week|month|year)s?`,
    ({ count, unit }, today) => toSeries({ unit: UNITS[unit!] }, count, today),
  ],
  [
    "every (?:weekday|workday)",
    (_, today) =>
      toSeries({ unit: "weekly", weekdays: WORKDAYS }, undefined, today),
  ],
  [
    `every (?:week on |${COUNT} weeks? on )?${SOME_WEEKDAYS}`,
    ({ count, weekdays }, today) =>
      toSeries(
        { unit: "weekly", weekdays: toWeekdays(weekdays!) },
        count,
        today,
      ),
  ],
  [
    `every (?<count>other) ${WEEKDAY}`,
    ({ count, weekday }, today) =>
      toSeries(
        { unit: "weekly", weekdays: toWeekdays(weekday!) },
        count,
        today,
      ),
  ],
  [
    `every (?:month|${COUNT} months?) on the last day`,
    ({ count }, today) =>
      toSeries({ unit: "monthly", lastDay: true }, count, today),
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

const NO_DATE = /^(.*?\S) (?:no|without a) date$/i;

/**
 * Finds a list such as "#Work" in a new task, and a due date or repetition at its end.
 * Returns null if there is neither.
 */
export function parseQuickAdd(
  text: string,
  /** Null to leave dates in the title. */
  today: string | null,
  lists: NamedList[] = [],
): QuickAdd | null {
  const input = text.trim().replace(/\s+/g, " ");
  const tag = findList(input, lists);
  const rest = tag?.rest ?? input;
  const when = today && parseDate(rest, today);
  return tag || when
    ? { title: rest, repeat: null, ...(when || {}), listId: tag?.id }
    : null;
}

/** Finds "#" and the name of a list, also one that has spaces. */
function findList(
  input: string,
  lists: NamedList[],
): { id?: string; rest: string } | null {
  // "Work trips" goes before "Work".
  const byLength = lists.toSorted((a, b) => b.name.length - a.name.length);
  for (const { index } of input.matchAll(/(?<!\S)#/g)) {
    const after = `${input.slice(index + 1)} `;
    const list = byLength.find(({ name }) =>
      after.toLowerCase().startsWith(`${normalize(name)} `),
    );
    if (list) {
      const end = index + 1 + normalize(list.name).length;
      const rest = `${input.slice(0, index).trim()} ${input.slice(end).trim()}`;
      // Without anything else, it is the title.
      return rest.trim() ? { id: list.id, rest: rest.trim() } : null;
    }
  }
  // While the name is being typed, it is the first one that fits.
  const [first] = suggestLists(input, lists);
  const [typed, start] = LIST_START.exec(input) ?? [""];
  const rest = input.slice(0, -typed.length).trim();
  return first && rest ? { id: start ? first.id : undefined, rest } : null;
}

const normalize = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();

const LIST_START = /(?<!\S)#([^#]*)$/;

/** The lists that the "#" at the end of a text could become. */
export function suggestLists<T extends NamedList>(
  text: string,
  lists: T[],
): T[] {
  const start = LIST_START.exec(text)?.[1].toLowerCase();
  return start === undefined
    ? []
    : lists.filter(
        ({ name }) =>
          normalize(name).startsWith(start) && normalize(name) !== start,
      );
}

/** Writes the name of a list in place of what was typed after the "#". */
export function completeList(text: string, { name }: NamedList): string {
  return text.replace(LIST_START, () => `#${name} `);
}

function parseDate(
  input: string,
  today: string,
): Omit<QuickAdd, "listId"> | null {
  const title = NO_DATE.exec(input)?.[1];
  if (title) {
    return { title, dueDate: null, repeat: null };
  }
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

/** Starts today, or on the first day after it that the rule allows. */
function toSeries(
  rule: Partial<RepeatRule> & { unit: RepeatUnit },
  count: string | undefined,
  today: string,
): Match {
  const every = count === "other" ? 2 : Number(count ?? 1);
  const { weekdays = [], lastDay = false } = rule;
  return {
    // "every 0 days" is no repetition.
    dueDate: every > 0 ? getFirstDate({ weekdays, lastDay }, today) : null,
    repeat: toRepeat({ ...rule, every }),
  };
}

/** Finds the weekdays in a text such as "mon, wed and friday". */
const toWeekdays = (text: string) =>
  WEEKDAYS.flatMap((name, index) =>
    new RegExp(`\\b${name.slice(0, 3)}`).test(text) ? index : [],
  );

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
