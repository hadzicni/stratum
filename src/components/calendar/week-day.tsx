import { useId, type PointerEvent, type ReactNode } from "react";

import {
  DayNoteMark,
  DayNoteSheet,
  NewDayNoteButton,
} from "@/components/calendar/day-note";
import { ShortTasks } from "@/components/calendar/short-tasks";
import { TaskList } from "@/components/tasks/task-list";
import { Button } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks/task-queries";
import { formatLongDate, getDayParts } from "@/lib/dates/due-date";
import { getWeekday, type Day } from "@/lib/dates/week";
import type { DayNote } from "@/lib/pages/day-note";
import type { Column } from "@/lib/tasks/board";
import { cn } from "@/lib/utils";

export type WeekTask = ListedTask & { completedOn: string | null };

/** A strip with the date and its tasks in short, or all of the day. */
export function WeekDay({
  day: { date, overdue, open: openTasks, done },
  earlier,
  note,
  lists,
  projects,
  columns,
  today,
  open,
  fadeIn,
  isDropTarget,
  draggedId,
  onMove,
  onPointerDown,
  onOpen,
}: {
  day: Day<WeekTask>;
  /** For today, the open tasks on the days of this week before it. */
  earlier: WeekTask[];
  note?: DayNote;
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
  open: boolean;
  fadeIn: boolean;
  isDropTarget: boolean;
  draggedId?: string;
  onMove: (tasks: Task[], date: string | null) => void;
  onPointerDown: (event: PointerEvent<HTMLElement>, task: Task) => void;
  onOpen: () => void;
}) {
  const contentId = useId();
  const isToday = date === today;
  // On a phone, the days that are over make room for the others.
  const isTile = date < today && !open;
  const listProps = { lists, projects, columns, today, hideDueDate: true };
  const openProps = {
    ...listProps,
    onMove: (task: Task, to: string | null) => onMove([task], to),
    onPointerDown,
    draggedId,
  };
  // What is left over, on today or on the day in the past it was due.
  const leftOver = date < today ? openTasks : overdue;
  const toMove = [...leftOver, ...earlier];
  const { day, weekday, month } = getDayParts(date, today);
  const count = overdue.length + openTasks.length;
  const name = [
    isToday && "Today",
    formatLongDate(date),
    count > 0 && `${count} open ${count === 1 ? "task" : "tasks"}`,
    note && "with a note",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <section
      data-date={date}
      data-weekday={getWeekday(date)}
      data-open={open ? "" : undefined}
      data-drop={isDropTarget ? "" : undefined}
      data-past={date < today ? "" : undefined}
      data-today={isToday ? "" : undefined}
      className={cn(
        "group/day relative flex min-h-12 items-center gap-3 overflow-hidden rounded-xl px-4 transition-[flex-grow,background-color] duration-travel ease-settle data-drop:inset-ring-2 data-drop:inset-ring-day lg:min-w-0 lg:shrink lg:grow lg:basis-0 lg:flex-col lg:items-start lg:gap-0 lg:px-0 data-open:min-h-72 data-open:flex-col data-open:items-stretch data-open:gap-0 data-open:px-0 lg:data-open:grow-8 @[60rem]/week:data-open:grow-4",
        isToday
          ? // The only one in its full color.
            "bg-day-solid text-white data-drop:inset-ring-white data-open:bg-day-tint data-open:text-foreground"
          : "bg-day-pale not-data-open:hover:bg-day-tint data-drop:bg-day-tint not-data-open:data-past:bg-layer not-data-open:data-past:hover:bg-accent data-open:bg-day-open data-open:inset-ring data-open:inset-ring-day-line",
        isTile
          ? "max-lg:min-h-18 max-lg:min-w-0 max-lg:flex-1 max-lg:flex-col max-lg:gap-1.5 max-lg:px-1 max-lg:py-2.5"
          : "max-lg:basis-full",
      )}
    >
      <h2 className="group-data-open/day:px-5 group-data-open/day:pt-5 group-data-today/day:group-data-open/day:bg-day-solid group-data-today/day:group-data-open/day:pb-5 lg:px-2.5 lg:pt-3.5 lg:group-data-open/day:px-7 lg:group-data-open/day:pt-5 xl:not-group-data-open/day:px-3">
        <button
          type="button"
          aria-label={name}
          aria-expanded={open}
          aria-controls={open ? contentId : undefined}
          className={cn(
            "flex items-center rounded-sm text-left whitespace-nowrap group-data-open/day:cursor-default group-data-open/day:flex-col group-data-open/day:items-start group-data-open/day:gap-2 not-group-data-open/day:after:absolute not-group-data-open/day:after:inset-0 not-group-data-open/day:after:rounded-xl focus-visible:outline-none focus-visible:after:absolute focus-visible:after:inset-0.5 focus-visible:after:rounded-[calc(var(--radius-xl)-2px)] focus-visible:after:border-2 focus-visible:after:border-ring group-data-today/day:focus-visible:after:border-white group-data-open/day:focus-visible:after:pointer-events-none lg:flex-col lg:items-start lg:gap-0.5",
            isTile ? "max-lg:flex-col max-lg:gap-0.5" : "gap-3",
          )}
          onClick={() => {
            if (!open) {
              onOpen();
            }
          }}
        >
          <span
            className={cn(
              "text-sm font-semibold text-muted-foreground group-data-today/day:text-white group-data-open/day:text-lg group-data-open/day:text-foreground",
              isTile && "max-lg:text-xs",
            )}
          >
            {open
              ? `${weekday}, ${month}`
              : isToday
                ? "Today"
                : weekday.slice(0, 3)}
          </span>
          <span
            className={cn(
              "date-number group-data-open/day:w-auto",
              isTile
                ? "max-lg:text-2xl"
                : "w-9 max-lg:not-group-data-open/day:order-first",
            )}
          >
            {day}
          </span>
        </button>
      </h2>
      {open
        ? !note && (
            <NewDayNoteButton
              day={date}
              className={cn(
                "absolute top-4 right-3 lg:right-5",
                isToday && "text-white hover:bg-white/15 hover:text-white",
              )}
            />
          )
        : note && <DayNoteMark className="lg:mx-2.5 lg:mt-1 xl:mx-3" />}
      {open ? (
        <div
          id={contentId}
          data-glide-clip=""
          className={cn(
            "px-5 pt-4 pb-6 lg:min-h-0 lg:w-[calc((100cqw-2.25rem)*8/14)] lg:flex-1 lg:overflow-y-auto lg:pt-6 lg:pr-10 lg:pl-7 @[60rem]/week:w-[calc((100cqw-2.25rem)*4/10)]",
            fadeIn && "animate-in duration-calm fade-in",
          )}
        >
          <div className="max-w-2xl space-y-6">
            {note && <DayNoteSheet note={note} />}
            {toMove.length > 0 && (
              <DayTasks
                title="Left over"
                titleClassName="text-overdue"
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-my-1.5 -mr-2.5"
                    onClick={() => onMove(toMove, today)}
                  >
                    {toMove.length > 1
                      ? `Move all ${toMove.length} to today`
                      : "Move to today"}
                  </Button>
                }
              >
                {leftOver.length > 0 && (
                  <TaskList tasks={leftOver} {...openProps} />
                )}
                {earlier.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {leftOver.length > 0 && "And "}
                    {earlier.length === 1
                      ? "1 task"
                      : `${earlier.length} tasks`}
                    {" from earlier this week"}
                  </p>
                )}
              </DayTasks>
            )}
            {date >= today && openTasks.length > 0 ? (
              <DayTasks title={toMove.length > 0 ? "Today" : undefined}>
                <TaskList tasks={openTasks} {...openProps} />
              </DayTasks>
            ) : (
              leftOver.length === 0 && (
                <p className="text-muted-foreground">
                  {done.length > 0
                    ? "All done."
                    : date < today
                      ? "Nothing was left to do."
                      : "Nothing planned. Add a task for this day."}
                </p>
              )
            )}
            {done.length > 0 && (
              <DayTasks title="Done" finished>
                <TaskList tasks={done} {...listProps} />
              </DayTasks>
            )}
          </div>
        </div>
      ) : (
        <ShortTasks
          open={[...overdue, ...openTasks]}
          done={done}
          late={date < today ? count : overdue.length}
          weekday={getWeekday(date)}
          className={
            isTile
              ? "max-lg:min-h-2.5 max-lg:flex-wrap max-lg:justify-center max-lg:gap-1"
              : "max-lg:ml-auto"
          }
        />
      )}
    </section>
  );
}

function DayTasks({
  title,
  titleClassName = "text-muted-foreground",
  action,
  finished,
  children,
}: {
  title?: string;
  titleClassName?: string;
  action?: ReactNode;
  /** All of them are done. */
  finished?: boolean;
  children: ReactNode;
}) {
  return (
    <div data-finished={finished ? "" : undefined}>
      {title && (
        <div className="mb-1 flex min-h-5 items-center justify-between gap-3">
          <h3 className={cn("text-sm font-semibold", titleClassName)}>
            {title}
          </h3>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
