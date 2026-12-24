import { DayTag } from "@/components/day-tag";
import type { Task } from "@/db/schema";
import { formatDueDate } from "@/lib/due-date";
import { summarizeTasks } from "@/lib/task-summary";

/** Says what is left to do on a page, and on which day it goes on. */
export function PageTasksSummary({
  tasks,
  today,
}: {
  tasks: Task[];
  today: string;
}) {
  const { total, open, overdue, next } = summarizeTasks(tasks, today);

  return (
    // Keeps its room without tasks, so that the text stays where it is when the
    // first one is added.
    <p className="flex min-h-11 flex-wrap items-baseline gap-x-2.5 gap-y-1 pt-2 pb-3 text-sm text-muted-foreground">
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
