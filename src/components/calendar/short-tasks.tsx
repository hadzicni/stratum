import type { Task } from "@/db/schema";
import { cn } from "@/lib/utils";

const MAX_SHOWN = 6;

const shortTitleClass =
  "line-clamp-2 min-w-0 text-xs wrap-anywhere hyphens-auto @max-[60rem]/week:hidden";

/**
 * A circle for each open task, like its checkbox, and filled if it is overdue. Where the
 * strips are wide enough, the titles are next to them.
 */
export function ShortTasks({
  open,
  done,
  late,
  weekday,
  className,
}: {
  open: Task[];
  done: Task[];
  /** How many of the open ones are overdue. They come first. */
  late: number;
  weekday: number;
  className?: string;
}) {
  const more = open.length - MAX_SHOWN;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex items-center gap-1.5 lg:mt-auto lg:flex-col lg:items-start lg:px-2.5 lg:pb-4 xl:px-3 @[60rem]/week:mt-5 @[60rem]/week:gap-2",
        className,
      )}
    >
      {more > 0 && (
        <span className="text-xs font-semibold text-day tabular-nums group-data-today/day:text-white @[60rem]/week:order-1">
          +{more}
        </span>
      )}
      {open.slice(0, MAX_SHOWN).map(({ id, title }, index) => (
        <span key={id} className="flex gap-1.5">
          <span
            data-glide={`circle-${id}`}
            // It keeps its color while it goes somewhere else.
            data-weekday={weekday}
            className={cn(
              "size-2.5 shrink-0 rounded-full border-2 border-current text-day group-data-today/day:text-white @[60rem]/week:mt-[0.2rem] @[60rem]/week:size-2 @[60rem]/week:border-[1.5px]",
              index < late && "bg-current",
            )}
          />
          <span
            className={cn(
              shortTitleClass,
              index < late && "text-overdue group-data-today/day:text-white",
            )}
          >
            {title}
          </span>
        </span>
      ))}
      {done.slice(0, Math.max(MAX_SHOWN - open.length, 0)).map((task) => (
        <span
          key={task.id}
          className={cn(
            shortTitleClass,
            "text-muted-foreground group-data-today/day:text-white/85",
          )}
        >
          {task.title}
        </span>
      ))}
    </span>
  );
}
