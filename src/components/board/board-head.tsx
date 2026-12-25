import type { ReactNode } from "react";

import { Count } from "@/components/shared/count";
import {
  viewHeadClass,
  viewSummaryClass,
  ViewTools,
} from "@/components/shared/view-head";
import { formatLongDate, getDayParts } from "@/lib/dates/due-date";
import { getWeekday } from "@/lib/dates/week";
import { countDue } from "@/lib/tasks/board";
import { toggle, type BoardFilter, type Due } from "@/lib/tasks/board-filter";
import { cn } from "@/lib/utils";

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
    <p className={viewSummaryClass}>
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

/** Hangs from the edge of the sheet in the full color of the day, as above the sign-in. */
const DayBand = ({ date }: { date: string }) => (
  <span
    aria-hidden="true"
    data-weekday={getWeekday(date)}
    className="-mt-[max(1rem,env(safe-area-inset-top))] flex w-15.5 shrink-0 items-end justify-center self-stretch rounded-b-2xl bg-day-solid pb-2.5 md:-mt-5 md:w-19 md:pb-3"
  >
    <span className="date-number text-[2.5rem] tracking-[-0.03em] text-white md:text-[3.125rem]">
      {Number(date.slice(8))}
    </span>
  </span>
);

/** The board of all tasks starts with the day. */
export function TodayHead({
  children,
  ...props
}: DueSummaryProps & {
  /** Next to "New task". */
  children: ReactNode;
}) {
  const { today } = props;
  const { weekday } = getDayParts(today, today);
  return (
    <header className={viewHeadClass}>
      <DayBand date={today} />
      <div className="mr-auto min-w-0">
        <h1 className="truncate font-title text-title">
          <span className="sr-only">Board, {formatLongDate(today)}</span>
          <span aria-hidden="true">{weekday}</span>
        </h1>
        <DueSummary {...props} />
      </div>
      <ViewTools>{children}</ViewTools>
    </header>
  );
}
