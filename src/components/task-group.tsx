import { useId, type ReactNode } from "react";

import { Count } from "@/components/count";
import { getDayId } from "@/components/done-strips";
import { formatDueDate, getDayParts, isTomorrow } from "@/lib/due-date";
import { getWeekday } from "@/lib/week";

/** The tasks of one day next to its date, as in an agenda. */
export function DayGroup({
  date,
  today,
  count,
  children,
}: {
  date: string;
  today: string;
  /** How many tasks were done on that day. */
  count: number;
  children: ReactNode;
}) {
  const headingId = useId();
  const { day, rest } = getDayParts(date, today);
  const name =
    date === today ? "Today" : isTomorrow(date, today) ? "Tomorrow" : undefined;

  return (
    <section
      id={getDayId(date)}
      aria-labelledby={headingId}
      data-weekday={getWeekday(date)}
      className="grid scroll-mt-20 grid-cols-[4rem_minmax(0,1fr)] gap-x-3 border-t py-5 first-of-type:border-t-0 first-of-type:pt-0 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
    >
      <h2 id={headingId}>
        <span className="sr-only">
          {[name, formatDueDate(date, today)].filter(Boolean).join(", ")}
        </span>
        <span aria-hidden="true" className="date-number block text-title">
          {day}
        </span>
        <span
          aria-hidden="true"
          className="mt-0.5 block text-xs font-medium text-muted-foreground sm:text-sm"
        >
          {name ?? rest}
        </span>
        <span className="block text-xs text-day sm:text-sm">
          <Count value={count} /> done
        </span>
      </h2>
      {children}
    </section>
  );
}

/** Says what belongs here, instead of tasks or pages. */
export function EmptyState({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl bg-muted px-5 py-6 sm:px-6">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 max-w-md text-muted-foreground">{children}</p>
    </section>
  );
}
