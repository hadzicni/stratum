import { useId, type ReactNode } from "react";

import { getDayId } from "@/components/completed/done-strips";
import { Count } from "@/components/shared/count";
import { formatDueDate, getDayParts, isTomorrow } from "@/lib/dates/due-date";
import { getWeekday } from "@/lib/dates/week";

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
  count?: number;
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
      data-glide={getDayId(date)}
      data-weekday={getWeekday(date)}
      data-finished={count === undefined ? undefined : ""}
      className="grid scroll-mt-8 grid-cols-[4rem_minmax(0,1fr)] gap-x-3 border-t py-3 first-of-type:border-t-0 first-of-type:pt-0 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
    >
      <h2 id={headingId} className="sm:pt-0.5">
        <span className="sr-only">
          {[name, formatDueDate(date, today)].filter(Boolean).join(", ")}
        </span>
        <span
          aria-hidden="true"
          className="block sm:flex sm:items-baseline sm:gap-2"
        >
          <span className="date-number block">{day}</span>
          <span className="mt-0.5 block text-xs font-medium text-muted-foreground sm:text-sm">
            {name ?? rest}
          </span>
        </span>
        {/* A single one speaks for itself. */}
        {count !== undefined && (
          <span className={count > 1 ? "block text-xs text-day" : "sr-only"}>
            <Count value={count} /> done
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}
