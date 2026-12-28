import { formatDateRange, parseDueDate } from "@/lib/dates/due-date";
import type { TaskMove } from "@/lib/tasks/task-input";

/** Counted from 0 for Sunday. */
export const MONDAY = 1;
const THURSDAY = 4;

/** What a week can start with: Sunday, Monday or Saturday. */
export type FirstDay = 0 | 1 | 6;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/** Moves a calendar date by a number of days. */
export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

/** Returns the weekday of a calendar date, from 0 for Sunday to 6. */
export function getWeekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** The first Monday that is neither today nor tomorrow. */
export function getNextMonday(today: string): string {
  const days = (MONDAY - getWeekday(today) + 7) % 7;
  return addDays(today, days > 1 ? days : days + 7);
}

/** All weekdays, in the order of a week. */
export const getWeekdays = (firstDay: FirstDay): number[] =>
  Array.from({ length: 7 }, (_, index) => (firstDay + index) % 7);

/** Returns the seven days of the week that contains a date. */
export function getWeek(date: string, firstDay: FirstDay): string[] {
  const start = addDays(date, -((getWeekday(date) - firstDay + 7) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/**
 * The number of a week in its year, as in ISO 8601: a week belongs to the year that its
 * Thursday is in. This also numbers those that do not start on a Monday.
 */
export function getWeekNumber(week: string[]): number {
  const thursday = week.find((date) => getWeekday(date) === THURSDAY)!;
  const newYear = `${thursday.slice(0, 4)}-01-01`;
  const day = (Date.parse(thursday) - Date.parse(newYear)) / DAY_IN_MS;
  return Math.floor(day / 7) + 1;
}

/**
 * Returns the week to show for the day in the address, or this week if that is
 * not a date, or too close to the first or last date there is.
 */
export function getShownWeek(
  day: unknown,
  today: string,
  firstDay: FirstDay,
): string[] {
  const date = parseDueDate(day);
  const week = date && getWeek(date, firstDay);
  return week && week.every((day) => parseDueDate(day))
    ? week
    : getWeek(today, firstDay);
}

/** Returns the day to open: the one asked for, else today, else the first. */
export function getOpenDay(
  days: string[],
  day: string | null,
  today: string,
): string {
  return [day, today].find((day) => day && days.includes(day)) ?? days[0];
}

/** The address that opens a day. The week starts with today. */
export function getDayHref(
  date: string,
  today: string,
): "/week" | `/week?day=${string}` {
  return date === today ? "/week" : `/week?day=${date}`;
}

/** Names a week, such as "This week" or "30 Nov – 6 Dec". */
export function getWeekTitle(days: string[], today: string): string {
  const titles = [
    ["This week", today],
    ["Next week", addDays(today, 7)],
    ["Last week", addDays(today, -7)],
  ];
  const title = titles.find(([, date]) => days.includes(date));
  if (title) {
    return title[0];
  }
  return formatDateRange(days[0], days[days.length - 1], today);
}

/** Moves tasks before the server has, in the order it will return them. */
export function applyMoves<
  T extends {
    id: string;
    dueDate: string | null;
    dueTime: string | null;
    priority: number;
    createdAt: Date;
  },
>(tasks: T[], moves: TaskMove[]): T[] {
  const dates = new Map(moves.map(({ id, dueDate }) => [id, dueDate]));
  return tasks
    .map((task) => {
      const dueDate = dates.get(task.id);
      return dueDate === undefined ? task : { ...task, dueDate };
    })
    .sort(
      (a, b) =>
        (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
        // After all others.
        (a.dueTime ?? "24:00").localeCompare(b.dueTime ?? "24:00") ||
        b.priority - a.priority ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );
}

type WeekTask = { dueDate: string | null; completedOn: string | null };

export type Day<T> = {
  date: string;
  /** Tasks from before this week. Only today has them. */
  overdue: T[];
  open: T[];
  done: T[];
};

/**
 * Puts open tasks on the day they are due, and completed ones on the day they
 * were completed. What is left over from earlier weeks moves to today. A task that
 * just lost its date is on no day.
 */
export function groupByDay<T extends WeekTask>(
  tasks: T[],
  days: string[],
  today: string,
): Day<T>[] {
  return days.map((date) => ({
    date,
    overdue: tasks.filter(
      (task) =>
        date === today &&
        !task.completedOn &&
        task.dueDate !== null &&
        task.dueDate < days[0],
    ),
    open: tasks.filter((task) => !task.completedOn && task.dueDate === date),
    done: tasks.filter((task) => task.completedOn === date),
  }));
}
