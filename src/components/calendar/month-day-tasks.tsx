import { useId } from "react";
import { PlusIcon } from "lucide-react";

import type { MonthTask } from "@/components/calendar/month-day";
import { ViewLink } from "@/components/shared/view-link";
import { useNewTask } from "@/components/tasks/new-task";
import { TaskList } from "@/components/tasks/task-list";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import { formatLongDate } from "@/lib/dates/due-date";
import { getDayHref, getWeekday, type Day } from "@/lib/dates/week";
import type { Column } from "@/lib/tasks/board";

/** The tasks of the chosen day below the month, where the days only have dots. */
export function MonthDayTasks({
  day: { date, overdue, open, done },
  onMove,
  ...props
}: {
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
  day: Day<MonthTask>;
  onMove: (task: Task, date: string | null) => void;
}) {
  const headingId = useId();
  const { openFor } = useNewTask();
  const openTasks = [...overdue, ...open];
  const listProps = { ...props, hideDueDate: true };

  return (
    <section
      aria-labelledby={headingId}
      data-weekday={getWeekday(date)}
      data-open=""
      data-today={date === props.today ? "" : undefined}
      className="mt-3 space-y-3 rounded-xl bg-day-open px-5 pt-4 pb-5 inset-ring inset-ring-day-line lg:hidden"
    >
      <div className="flex items-center gap-1">
        <h2 id={headingId} className="mr-auto min-w-0 text-lg font-semibold">
          {formatLongDate(date)}
        </h2>
        <ViewLink
          href={getDayHref(date, props.today)}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          Open
          <span className="sr-only"> in the week</span>
        </ViewLink>
        {date >= props.today && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-haspopup="dialog"
            aria-label="Add a task on this day"
            className="-mr-2"
            onClick={() => openFor(date)}
          >
            <PlusIcon />
          </Button>
        )}
      </div>
      {openTasks.length > 0 && (
        <TaskList tasks={openTasks} {...listProps} onMove={onMove} />
      )}
      {done.length > 0 && (
        <div data-finished="">
          <h3 className="mb-1 text-sm font-semibold text-muted-foreground">
            Done
          </h3>
          <TaskList tasks={done} {...listProps} />
        </div>
      )}
      {openTasks.length + done.length === 0 && (
        <p className="text-muted-foreground">
          {date < props.today ? "Nothing was planned." : "Nothing planned."}
        </p>
      )}
    </section>
  );
}
