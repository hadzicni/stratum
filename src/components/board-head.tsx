import { Count } from "@/components/count";
import { NewTaskButton } from "@/components/new-task";
import { countDue } from "@/lib/board";
import { formatLongDate, getDayParts } from "@/lib/due-date";
import { getWeekday } from "@/lib/week";

type Tasks = Parameters<typeof countDue>[0];

/** What is due and what is overdue, in one line. */
export function DueSummary({ tasks, today }: { tasks: Tasks; today: string }) {
  const { due, overdue, done } = countDue(tasks, today);
  return (
    <p className="truncate text-sm text-muted-foreground">
      {due > 0 ? (
        <>
          <Count value={due} /> due today
        </>
      ) : done > 0 && overdue === 0 ? (
        "All done for today"
      ) : (
        "Nothing due today"
      )}
      {overdue > 0 && (
        <>
          ,{" "}
          <span className="font-medium text-overdue">
            <Count value={overdue} /> overdue
          </span>
        </>
      )}
    </p>
  );
}

/** The board of all tasks starts with the day. */
export function TodayHead({ tasks, today }: { tasks: Tasks; today: string }) {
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
        <DueSummary tasks={tasks} today={today} />
      </div>
      <NewTaskButton />
    </header>
  );
}
