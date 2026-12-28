import { Count } from "@/components/shared/count";
import { DayTag } from "@/components/shared/day-tag";
import type { ProjectSummary } from "@/db/projects/projects";
import { formatShortDate } from "@/lib/dates/due-date";
import type { DayCounts } from "@/lib/dates/year";
import { cn } from "@/lib/utils";

/** How many tasks of a project are done, as a line that fills up. It has no color. */
export function ProjectProgress({
  open,
  done,
  completed,
  barClass,
}: DayCounts & { completed: boolean; barClass?: string }) {
  const total = open + done;
  if (total === 0) {
    return completed ? null : <span>No tasks yet</span>;
  }
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        aria-hidden="true"
        className={cn(
          "h-1.5 w-14 overflow-hidden rounded-full bg-foreground/12 sm:w-20",
          barClass,
        )}
      >
        <span
          className="fill block h-full rounded-full bg-foreground/70 transition-[width] duration-calm ease-settle [--from:-100%_0]"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </span>
      <span>
        <Count value={done} /> of <Count value={total} /> done
      </span>
    </span>
  );
}

/** When a project starts, as long as it has not, and when it ends. */
export function ProjectDates({
  project: { startDate, endDate, completedAt },
  today,
}: {
  project: ProjectSummary;
  today: string;
}) {
  if (completedAt) {
    return <span>Completed</span>;
  }
  return (
    <>
      {startDate && startDate > today && (
        <DayTag date={startDate}>
          From {formatShortDate(startDate, today)}
        </DayTag>
      )}
      {endDate &&
        (endDate < today ? (
          // Rust is only for tasks.
          <span>Ended {formatShortDate(endDate, today)}</span>
        ) : (
          <DayTag date={endDate}>
            {endDate === today
              ? "Ends today"
              : `Until ${formatShortDate(endDate, today)}`}
          </DayTag>
        ))}
    </>
  );
}
