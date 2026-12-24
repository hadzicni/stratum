import type { ReactNode } from "react";

import { Count } from "@/components/count";
import { NewTaskButton } from "@/components/new-task";
import { countDue } from "@/lib/board";
import { toggle, type BoardFilter, type Due } from "@/lib/board-filter";
import { formatLongDate, getDayParts } from "@/lib/due-date";
import { cn } from "@/lib/utils";
import { getWeekday } from "@/lib/week";

type Tasks = Parameters<typeof countDue>[0];

type DueSummaryProps = {
  tasks: Tasks;
  today: string;
  filter: BoardFilter;
  onFilter: (filter: BoardFilter) => void;
};

/** What is due and what is overdue, in one line. Each leads to these tasks alone. */
export function DueSummary({
  tasks,
  today,
  filter,
  onFilter,
}: DueSummaryProps) {
  const { due, overdue, done } = countDue(tasks, today);

  const filterBy = (value: Due, className: string, children: ReactNode) => (
    <button
      type="button"
      aria-pressed={filter.due.includes(value)}
      title="Show only these"
      className={cn(
        "relative rounded-sm underline decoration-transparent decoration-[1.5px] underline-offset-4 transition-[color,text-decoration-color] after:absolute after:-inset-x-1 after:-inset-y-2 hover:decoration-current/40 aria-pressed:decoration-current",
        className,
      )}
      onClick={() => onFilter({ ...filter, due: toggle(filter.due, value) })}
    >
      {children}
    </button>
  );

  return (
    <p className="truncate text-sm text-muted-foreground">
      {due > 0
        ? filterBy(
            "today",
            "hover:text-foreground aria-pressed:text-foreground",
            <>
              <Count value={due} /> due today
            </>,
          )
        : done > 0 && overdue === 0
          ? "All done for today"
          : "Nothing due today"}
      {overdue > 0 && (
        <>
          ,{" "}
          {filterBy(
            "overdue",
            "font-medium text-overdue",
            <>
              <Count value={overdue} /> overdue
            </>,
          )}
        </>
      )}
    </p>
  );
}

/** The board of all tasks starts with the day. */
export function TodayHead({
  children,
  ...props
}: DueSummaryProps & {
  /** Next to "New task". */
  children: ReactNode;
}) {
  const { today } = props;
  const { day, weekday, month } = getDayParts(today, today);
  return (
    <header className="mb-3 flex items-center gap-3 md:mb-2.5">
      <span
        aria-hidden="true"
        data-weekday={getWeekday(today)}
        className="date-number ml-1 text-[2.875rem] tracking-[-0.035em]"
      >
        {day}
      </span>
      <div className="mr-auto min-w-0">
        <h1 className="truncate text-lg font-semibold tracking-tight">
          <span className="sr-only">Board, {formatLongDate(today)}</span>
          <span aria-hidden="true">
            {weekday}
            <span className="max-[22.5rem]:hidden">, {month}</span>
          </span>
        </h1>
        <DueSummary {...props} />
      </div>
      {children}
      <NewTaskButton />
    </header>
  );
}
