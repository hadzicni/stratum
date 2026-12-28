import { addDays, getShownWeek, type FirstDay } from "@/lib/dates/week";

type OpenTask = { dueDate: string | null };
type DoneTask = { completedOn: string };

export type ReviewDay<T> = { date: string; tasks: T[] };

/** The week to look back on for a day in the address, at most the current one. */
export function getReviewWeek(
  day: unknown,
  today: string,
  firstDay: FirstDay,
): string[] {
  const week = getShownWeek(day, today, firstDay);
  return week[0] > today ? getShownWeek(undefined, today, firstDay) : week;
}

/** The address of the review of a week. */
export function getReviewHref(
  week: string[],
  today: string,
): "/week/review" | `/week/review?day=${string}` {
  return week.includes(today) ? "/week/review" : `/week/review?day=${week[0]}`;
}

/** What is left of this week goes to the next one, and of an earlier one to today. */
export const getRestDate = (week: string[], today: string): string =>
  week.includes(today) ? addDays(week[0], 7) : today;

/** What comes next is the week after, or nothing once that is over too. */
export function getNextWeek(week: string[], today: string): string[] {
  const next = week.map((date) => addDays(date, 7));
  return next[next.length - 1] >= today ? next : [];
}

/** Splits tasks into those done on each day, those left over and those of next week. */
export function groupReview<T extends OpenTask, D extends DoneTask>(
  { open, done }: { open: T[]; done: D[] },
  week: string[],
  today: string,
): { done: ReviewDay<D>[]; rest: T[]; next: ReviewDay<T>[] } {
  const last = week[week.length - 1];
  return {
    done: week.map((date) => ({
      date,
      tasks: done.filter(({ completedOn }) => completedOn === date),
    })),
    rest: open.filter(({ dueDate }) => dueDate !== null && dueDate <= last),
    next: getNextWeek(week, today)
      .map((date) => ({
        date,
        tasks: open.filter(({ dueDate }) => dueDate === date),
      }))
      .filter(({ tasks }) => tasks.length > 0),
  };
}
