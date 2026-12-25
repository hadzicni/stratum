"use client";

import {
  useId,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  ViewTransition,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import {
  CalendarIcon,
  CalendarRangeIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
} from "lucide-react";

import { moveOnBoardAction } from "@/app/actions";
import { DayNoteMark } from "@/components/day-note";
import { Glide } from "@/components/glide";
import { useNewTask } from "@/components/new-task";
import { TaskDialog } from "@/components/task-dialog";
import { TaskList } from "@/components/task-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { DaysSummary, viewHeadClass, ViewTools } from "@/components/view-head";
import { ViewLink } from "@/components/view-link";
import type { ProjectSummary } from "@/db/projects";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import type { Column } from "@/lib/board";
import { startDrag } from "@/lib/drag";
import { formatLongDate, getDayParts } from "@/lib/due-date";
import { addMonths, getMonthHref, getMonthTitle, toColumns } from "@/lib/month";
import { useDeleteTask } from "@/lib/use-delete-task";
import { useWaitingNotice } from "@/lib/use-waiting-notice";
import { useMoveTasks } from "@/lib/use-move-tasks";
import { cn } from "@/lib/utils";
import {
  addDays,
  applyMoves,
  getDayHref,
  getWeekday,
  groupByDay,
  type Day,
} from "@/lib/week";
import { useServerChange } from "@/lib/use-server-change";
import { getYearHref } from "@/lib/year";

const EARLIER_MONTH = "earlier-month";
const LATER_MONTH = "later-month";

const getStripClasses = (index: number) => ({
  [EARLIER_MONTH]: `strip earlier strip-${6 - index}`,
  [LATER_MONTH]: `strip later strip-${index}`,
  default: "none",
});

/** The height of a task with the gap below it. */
const TASK_PX = 27;
const MAX_DOTS = 3;

/** From here on, a day has room for its tasks. Below, they are under the month. */
const WIDE = "(width >= 64rem)";

/** How far an arrow key goes. */
const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

type MonthTask = ListedTask & { completedOn: string | null };

type MonthProps = {
  month: string;
  /** Whole weeks. */
  dates: string[];
  tasks: MonthTask[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
  /** The days that have a note. */
  noteDays: string[];
};

/** The strips of the week, each with all of its days in a month. */
export function Month({
  month,
  dates,
  tasks: savedTasks,
  lists,
  projects,
  columns,
  today,
  noteDays,
}: MonthProps) {
  const [tasks, showMoves] = useOptimistic(savedTasks, applyMoves<MonthTask>);
  const [, startChange] = useServerChange();
  const moveTasks = useMoveTasks(today);
  const deleteTask = useDeleteTask();
  const sayWaiting = useWaitingNotice();
  const root = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; date?: string }>();
  // Tab leads to one day and its tasks, and the arrow keys to the others.
  const [picked, setPicked] = useState<string>();
  const current = [picked, today].find((day) => day && dates.includes(day));
  const activeDate = current ?? `${month}-01`;
  // The task stays while its dialog closes.
  const [opened, setOpened] = useState<{ task: MonthTask; open: boolean }>();
  const openedRow = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(3);

  const days = new Map(
    groupByDay(tasks, dates, today).map((day) => [day.date, day]),
  );
  const isCurrentMonth = today.startsWith(month);

  // As many tasks as fit into a day.
  useLayoutEffect(() => {
    const list = root.current!.querySelector("[data-tasks]")!;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.height > 0) {
        setRoom(Math.max(1, Math.floor(contentRect.height / TASK_PX)));
      }
    });
    observer.observe(list);
    return () => observer.disconnect();
    // Another month has days of its own.
  }, [month, dates.length]);

  function handleMove(task: Task, date: string | null) {
    startChange(async () => {
      showMoves([{ id: task.id, dueDate: date }]);
      await moveTasks([task], date);
    });
  }

  function handlePointerDown(
    event: PointerEvent<HTMLElement>,
    task: MonthTask,
  ) {
    startDrag<string>(event.nativeEvent, event.currentTarget, {
      name: `task-${task.id}`,
      root: root.current!,
      findTarget: ({ x, y }) => {
        const date = document
          .elementFromPoint(x, y)
          ?.closest<HTMLElement>("[data-date]")?.dataset.date;
        // A day in the past is over.
        return date && date !== task.dueDate && date >= today
          ? date
          : undefined;
      },
      onTarget: (date) => setDrag({ id: task.id, date }),
      onEnd: (date) =>
        flushSync(() => {
          setDrag(undefined);
          if (date) {
            handleMove(task, date);
          }
        }),
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const step = STEPS[event.key];
    const target = event.target as HTMLElement;
    const date = target.closest<HTMLElement>("[data-date]")?.dataset.date;
    if (
      !step ||
      !date ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      !root.current!.contains(target)
    ) {
      return;
    }
    const to = addDays(date, step);
    const taskId =
      target.closest<HTMLElement>("[data-task-id]")?.dataset.taskId;
    if (event.altKey) {
      const task = tasks.find(({ id }) => id === taskId);
      if (!task || task.completedOn) {
        return;
      }
      if (to >= today && dates.includes(to)) {
        flushSync(() => {
          setPicked(to);
          handleMove(task, to);
        });
        // A day that is full does not show all of its tasks.
        (
          root.current!.querySelector<HTMLElement>(
            `[data-task-id="${taskId}"]`,
          ) ??
          root.current!.querySelector<HTMLElement>(`[data-date="${to}"] > a`)
        )?.focus();
      }
    } else if (dates.includes(to)) {
      setPicked(to);
      root
        .current!.querySelector<HTMLElement>(`[data-date="${to}"] > a`)
        ?.focus();
    }
    event.preventDefault();
  }

  return (
    <>
      <header className={viewHeadClass}>
        <div className="mr-auto min-w-0">
          <h1 className="truncate font-title text-title max-sm:text-2xl">
            {getMonthTitle(month)}
          </h1>
          <DaysSummary
            days={[...days.values()].filter(({ date }) =>
              date.startsWith(month),
            )}
          />
        </div>
        <ViewTools>
          {!isCurrentMonth && (
            <Link
              href="/month"
              transitionTypes={[
                today.slice(0, 7) < month ? EARLIER_MONTH : LATER_MONTH,
              ]}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "max-sm:hidden",
              )}
            >
              Today
            </Link>
          )}
          <div className="flex">
            <Link
              href={getMonthHref(addMonths(month, -1), today)}
              transitionTypes={[EARLIER_MONTH]}
              aria-label="Previous month"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            >
              <ChevronLeftIcon />
            </Link>
            <Link
              href={getMonthHref(addMonths(month, 1), today)}
              transitionTypes={[LATER_MONTH]}
              aria-label="Next month"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            >
              <ChevronRightIcon />
            </Link>
          </div>
          <ViewLink
            href={getDayHref(isCurrentMonth ? today : `${month}-01`, today)}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              // The bar at the bottom has it too.
              "max-sm:hidden",
            )}
          >
            <CalendarRangeIcon />
            Week
          </ViewLink>
          <ViewLink
            href={getYearHref(month.slice(0, 4), today)}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <CalendarIcon />
            <span className="max-sm:sr-only">Year</span>
          </ViewLink>
        </ViewTools>
      </header>
      <div
        ref={root}
        className="grid grid-cols-7 gap-0.75 lg:min-h-0 lg:flex-1 lg:gap-1.5"
        onKeyDown={handleKeyDown}
      >
        {toColumns(dates).map((column, index) => (
          <ViewTransition
            key={column[0]}
            default="none"
            enter={getStripClasses(index)}
            exit={getStripClasses(index)}
          >
            <section
              data-weekday={getWeekday(column[0])}
              aria-label={getDayParts(column[0], today).weekday}
              className="flex min-w-0 flex-col overflow-hidden rounded-lg bg-day-pale lg:rounded-xl"
            >
              <h2
                aria-hidden="true"
                className="pt-2 pb-1 text-center text-xs font-semibold text-muted-foreground lg:px-2.5 lg:pt-3 lg:text-left lg:text-sm"
              >
                {getDayParts(column[0], today).weekday.slice(0, 3)}
              </h2>
              <ol className="flex flex-1 flex-col">
                {column.map((date) => (
                  <MonthDay
                    key={date}
                    day={days.get(date)!}
                    hasNote={noteDays.includes(date)}
                    today={today}
                    outside={!date.startsWith(month)}
                    active={date === activeDate}
                    isDropTarget={date === drag?.date}
                    draggedId={drag?.id}
                    room={room}
                    onPick={() => setPicked(date)}
                    onPointerDown={handlePointerDown}
                    onOpenTask={(task, row) => {
                      openedRow.current = row;
                      setOpened({ task, open: true });
                    }}
                  />
                ))}
              </ol>
            </section>
          </ViewTransition>
        ))}
        <Glide
          key={month}
          within={root}
          selector="[data-glide]:not([data-dragged])"
          on={tasks}
        />
      </div>
      <DayTasks
        day={days.get(activeDate)!}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
        onMove={handleMove}
      />
      {opened && (
        <TaskDialog
          open={opened.open}
          onOpenChange={(open) => setOpened({ ...opened, open })}
          finalFocus={openedRow}
          card={openedRow}
          task={tasks.find(({ id }) => id === opened.task.id) ?? opened.task}
          lists={lists}
          projects={projects}
          columns={columns}
          today={today}
          onColumn={(column) =>
            startChange(async () =>
              sayWaiting(
                opened.task,
                await moveOnBoardAction({ id: opened.task.id, column }),
              ),
            )
          }
          onDelete={() => startChange(() => deleteTask(opened.task))}
        />
      )}
    </>
  );
}

/** The tasks of the chosen day below the month, where the days only have dots. */
function DayTasks({
  day: { date, overdue, open, done },
  onMove,
  ...props
}: Pick<MonthProps, "lists" | "projects" | "columns" | "today"> & {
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

/**
 * The number leads to the day in its week. Small screens show dots for the tasks, and
 * the number shows them below the month instead.
 */
function MonthDay({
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
                    {task.dueTime}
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
