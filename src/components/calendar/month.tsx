"use client";

import {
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
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { moveOnBoardAction } from "@/actions/tasks";
import { CalendarSwitch } from "@/components/calendar/calendar-switch";
import { type MonthTask, MonthDay } from "@/components/calendar/month-day";
import { MonthDayTasks } from "@/components/calendar/month-day-tasks";
import { Glide } from "@/components/shared/glide";
import {
  DaysSummary,
  viewHeadClass,
  ViewTools,
} from "@/components/shared/view-head";
import { TaskDialog } from "@/components/tasks/task-dialog";
import { buttonVariants } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import { useDeleteTask } from "@/hooks/use-delete-task";
import { useMoveTasks } from "@/hooks/use-move-tasks";
import { useServerChange } from "@/hooks/use-server-change";
import { useWaitingNotice } from "@/hooks/use-waiting-notice";
import { getDayParts } from "@/lib/dates/due-date";
import {
  addMonths,
  getMonthHref,
  getMonthTitle,
  toColumns,
  toWeeks,
} from "@/lib/dates/month";
import {
  addDays,
  applyMoves,
  getWeekday,
  getWeekNumber,
  groupByDay,
} from "@/lib/dates/week";
import { startDrag } from "@/lib/motion/drag";
import type { Column } from "@/lib/tasks/board";
import { cn } from "@/lib/utils";

const EARLIER_MONTH = "earlier-month";
const LATER_MONTH = "later-month";

const getStripClasses = (index: number) => ({
  [EARLIER_MONTH]: `strip earlier strip-${6 - index}`,
  [LATER_MONTH]: `strip later strip-${index}`,
  default: "none",
});

/** The height of a task with the gap below it. */
const TASK_PX = 27;

/** How far an arrow key goes. */
const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/** The number of each week next to its days, where there is room for it. */
const WeekNumbers = ({ dates }: { dates: string[] }) => (
  <ol
    aria-label="Weeks"
    className="flex flex-col pt-7 text-xs text-muted-foreground tabular-nums max-md:hidden lg:pt-9"
  >
    {toWeeks(dates).map((week) => (
      <li key={week[0]} className="flex-1 border-t border-transparent pt-2.5">
        <span className="sr-only">Week </span>
        {getWeekNumber(week)}
      </li>
    ))}
  </ol>
);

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

  const calendar = { current: "month", date: activeDate, today } as const;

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
          <CalendarSwitch {...calendar} place="head" />
        </ViewTools>
      </header>
      <CalendarSwitch {...calendar} place="row" />
      <div
        ref={root}
        className="grid grid-cols-7 gap-0.75 md:grid-cols-[1.25rem_repeat(7,minmax(0,1fr))] lg:min-h-0 lg:flex-1 lg:gap-1.5"
        onKeyDown={handleKeyDown}
      >
        <WeekNumbers dates={dates} />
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
      <MonthDayTasks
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
