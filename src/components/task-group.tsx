import { useId, type ReactNode } from "react";

import { formatDueDate, getDayParts, isTomorrow } from "@/lib/due-date";
import { cn } from "@/lib/utils";
import { getWeekday } from "@/lib/week";

/** Tasks under a title, with their number. */
export function TaskGroup({
  title,
  count,
  overdue,
  children,
}: {
  title: string;
  count: number;
  overdue?: boolean;
  children: ReactNode;
}) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className={cn(
          "mb-1.5 flex items-baseline gap-2 text-lg font-semibold tracking-tight",
          overdue && "text-overdue",
        )}
      >
        {title}{" "}
        <span
          className={cn(
            "text-base font-normal tabular-nums",
            !overdue && "text-muted-foreground",
          )}
        >
          {count}
        </span>
      </h2>
      {children}
    </section>
  );
}

/** The tasks of one day next to its date, as in an agenda. */
export function DayGroup({
  date,
  today,
  children,
}: {
  date: string;
  today: string;
  children: ReactNode;
}) {
  const headingId = useId();
  const { day, rest } = getDayParts(date, today);
  const name =
    date === today ? "Today" : isTomorrow(date, today) ? "Tomorrow" : undefined;

  return (
    <section
      aria-labelledby={headingId}
      data-weekday={getWeekday(date)}
      className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3 border-t py-5 first-of-type:border-t-0 first-of-type:pt-0 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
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
