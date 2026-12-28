import type { PointerEvent } from "react";
import { CheckIcon, PlusIcon } from "lucide-react";

import { DayNoteMark } from "@/components/calendar/day-note";
import { useDatePreferences } from "@/components/shared/date-preferences";
import { ViewLink } from "@/components/shared/view-link";
import { useNewTask } from "@/components/tasks/new-task";
import { Button } from "@/components/ui/button";
import type { ListedTask } from "@/db/tasks/task-queries";
import { formatLongDate } from "@/lib/dates/due-date";
import { writeTime } from "@/lib/dates/today";
import { getDayHref, type Day } from "@/lib/dates/week";
import { cn } from "@/lib/utils";

const MAX_DOTS = 3;

/** From here on, a day has room for its tasks. Below, they are under the month. */
const WIDE = "(width >= 64rem)";

export type MonthTask = ListedTask & { completedOn: string | null };

/**
 * The number leads to the day in its week. Small screens show dots for the tasks, and
 * the number shows them below the month instead.
 */
export function MonthDay({
  day: { date, overdue, open, done },
  hasNote,
  today,
  outside,
  active,
  isDropTarget,
  draggedId,
  room,
  onPick,
  onPointerDown,
  onOpenTask,
}: {
  day: Day<MonthTask>;
  hasNote: boolean;
  today: string;
  /** In another month. */
  outside: boolean;
  active: boolean;
  isDropTarget: boolean;
  draggedId?: string;
  room: number;
  onPick: () => void;
  onPointerDown: (event: PointerEvent<HTMLElement>, task: MonthTask) => void;
  onOpenTask: (task: MonthTask, row: HTMLElement) => void;
}) {
  const { clock } = useDatePreferences();
  const { openFor } = useNewTask();
  const openTasks = [...overdue, ...open];
  const tasks = [...openTasks, ...done];
  const shown = tasks.length > room ? tasks.slice(0, room - 1) : tasks;
  const more = tasks.length - shown.length;
  const isToday = date === today;
  const name = [
    isToday && "Today",
    formatLongDate(date),
    openTasks.length > 0 &&
      `${openTasks.length} open ${openTasks.length === 1 ? "task" : "tasks"}`,
    hasNote && "with a note",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <li
      data-date={date}
      className={cn(
        "group/day relative flex min-h-[clamp(3rem,8dvh,6rem)] flex-1 flex-col items-center border-t border-background transition-colors duration-quick lg:min-h-22 lg:items-stretch",
        isDropTarget && "bg-day-tint inset-ring-2 inset-ring-day",
        isToday && !isDropTarget && "bg-day-tint",
        active && "max-lg:rounded-md max-lg:inset-ring-2 max-lg:inset-ring-day",
      )}
    >
      <ViewLink
        href={getDayHref(date, today)}
        draggable={false}
        tabIndex={active ? undefined : -1}
        aria-label={name}
        aria-current={isToday ? "date" : undefined}
        // Not called for a click that opens a new tab.
        onNavigate={(event) => {
          if (!window.matchMedia(WIDE).matches) {
            event.preventDefault();
            onPick();
          }
        }}
        className={cn(
          "date-number mt-1.5 rounded-sm p-0.5 text-[1.0625rem] after:absolute after:inset-0 hover:after:bg-day/6 focus-visible:outline-none focus-visible:after:inset-0.5 focus-visible:after:rounded-md focus-visible:after:border-2 focus-visible:after:border-ring lg:mx-2 lg:self-start",
          // Lighter instead of faded, so that they can still be read.
          (outside || date < today) && "font-normal text-muted-foreground",
          isToday &&
            "mt-1 min-w-7 bg-day-solid px-1.5 py-1 text-center text-white lg:mx-1",
        )}
      >
        {Number(date.slice(8))}
      </ViewLink>
      {hasNote && (
        <DayNoteMark
          className={cn(
            "absolute top-2.5 right-2.5 max-lg:hidden",
            // Makes room for the button.
            date >= today &&
              "transition-transform duration-quick group-focus-within/day:-translate-x-6 group-hover/day:-translate-x-6 pointer-coarse:-translate-x-7",
          )}
        />
      )}
      {/* On a small screen, a day has no room for it. */}
      {date >= today && (
        <Button
          variant="ghost"
          size="icon-xs"
          tabIndex={active ? undefined : -1}
          aria-haspopup="dialog"
          aria-label={`Add a task on ${formatLongDate(date)}`}
          className="absolute top-1 right-1.5 text-day opacity-0 group-focus-within/day:opacity-100 group-hover/day:opacity-100 hover:bg-day/10 hover:text-day max-lg:hidden pointer-coarse:size-8 pointer-coarse:opacity-100"
          onClick={() => openFor(date)}
        >
          <PlusIcon />
        </Button>
      )}
      <span
        aria-hidden="true"
        className="mt-1 flex items-center gap-0.75 text-day lg:hidden"
      >
        {openTasks.slice(0, MAX_DOTS).map(({ id, dueDate }) => (
          <span
            key={id}
            className={cn(
              "size-1.5 rounded-full border-[1.5px] border-current",
              dueDate! < today && "bg-current",
            )}
          />
        ))}
        {openTasks.length > MAX_DOTS && (
          <span className="text-[0.625rem] leading-none font-semibold">+</span>
        )}
        {openTasks.length === 0 && done.length > 0 && (
          <CheckIcon className="size-2.5 stroke-3" />
        )}
      </span>
      {hasNote && <DayNoteMark className="mt-1 lg:hidden" />}
      <ul
        data-tasks=""
        data-glide-clip=""
        className="mt-1 min-h-0 flex-1 space-y-0.75 overflow-hidden px-1 pb-1 max-lg:hidden xl:px-1.5"
      >
        {shown.map((task) => {
          const isDone = task.completedOn !== null;
          const isOverdue = !isDone && task.dueDate! < today;
          return (
            <li key={task.id}>
              <button
                type="button"
                data-task-id={task.id}
                data-glide={`task-${task.id}`}
                data-dragged={task.id === draggedId ? "" : undefined}
                aria-haspopup="dialog"
                tabIndex={active ? undefined : -1}
                title={task.title}
                className={cn(
                  "relative flex h-6 w-full items-center gap-1.5 rounded-md pr-1.5 pl-1.5 text-left text-sm select-none",
                  isDone
                    ? "text-muted-foreground hover:bg-day/8"
                    : "transition-colors hover:bg-day/8",
                  task.id === draggedId && "opacity-40",
                )}
                onPointerDown={
                  isDone ? undefined : (event) => onPointerDown(event, task)
                }
                onClick={(event) => onOpenTask(task, event.currentTarget)}
              >
                {isDone ? (
                  <CheckIcon
                    aria-label="Done"
                    className="size-3 shrink-0 stroke-3 text-day"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 shrink-0 rounded-full border-2 border-day",
                      isOverdue && "bg-day",
                    )}
                  />
                )}
                {task.dueTime && !isDone && !isOverdue && (
                  <span className="shrink-0 text-xs text-muted-foreground max-xl:sr-only">
                    {writeTime(task.dueTime, clock)}
                  </span>
                )}
                <span className={cn("truncate", isOverdue && "text-overdue")}>
                  {task.title}
                </span>
              </button>
            </li>
          );
        })}
        {more > 0 && (
          <li
            aria-hidden="true"
            className="pl-1.5 text-xs leading-6 font-medium text-day"
          >
            {more} more
          </li>
        )}
      </ul>
    </li>
  );
}
