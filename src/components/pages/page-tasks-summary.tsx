import { DayTag } from "@/components/shared/day-tag";
import type { Task } from "@/db/schema";
import { formatDueDate } from "@/lib/dates/due-date";
import { summarizeTasks } from "@/lib/tasks/task-summary";
import { cn } from "@/lib/utils";

/** Says what is left to do on a page, and on which day it goes on. */
export function PageTasksSummary({
  tasks,
  today,
  className,
}: {
  tasks: Task[];
  today: string;
  className?: string;
}) {
  const { total, open, overdue, next } = summarizeTasks(tasks, today);

  return (
    <p
      className={cn(
        "flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-sm text-muted-foreground empty:hidden",
        className,
      )}
    >
      {total > 0 && (
        <span>
          {open === 0
            ? "All tasks done"
            : `${open} open ${open === 1 ? "task" : "tasks"}`}
        </span>
      )}
      {overdue > 0 && <span className="text-overdue">{overdue} overdue</span>}
      {next && (
        <span>
          Next{" "}
          <DayTag date={next}>
            {next === today ? "Today" : formatDueDate(next, today)}
          </DayTag>
        </span>
      )}
    </p>
  );
}
