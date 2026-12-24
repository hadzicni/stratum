"use client";

import {
  useId,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  ViewTransition,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LayersIcon,
} from "lucide-react";

import {
  DayNoteMark,
  DayNoteSheet,
  NewDayNoteButton,
} from "@/components/day-note";
import { Glide } from "@/components/glide";
import { NewTaskButton } from "@/components/new-task";
import { TaskList } from "@/components/task-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import type { Column } from "@/lib/board";
import type { DayNote } from "@/lib/day-note";
import { startDrag } from "@/lib/drag";
import { formatDueDate, formatLongDate, getDayParts } from "@/lib/due-date";
import { getMonthHref } from "@/lib/month";
import { getReviewHref } from "@/lib/review";
import { useMoveTasks } from "@/lib/use-move-tasks";
import { cn } from "@/lib/utils";
import {
  addDays,
  applyMoves,
  getDayHref,
  getOpenDay,
  getWeekday,
  getWeekTitle,
  groupByDay,
  type Day,
} from "@/lib/week";
import { useServerChange } from "@/lib/use-server-change";

const MAX_DOTS = 6;

const EARLIER_WEEK = "earlier-week";
const LATER_WEEK = "later-week";

/** One strip follows the other, and the first is the one that comes in furthest. */
const getStripClasses = (index: number) => ({
  [EARLIER_WEEK]: `strip earlier strip-${6 - index}`,
  [LATER_WEEK]: `strip later strip-${index}`,
  default: "none",
});

type WeekTask = ListedTask & { completedOn: string | null };

type WeekProps = {
  /** The seven days. */
  dates: string[];
  tasks: WeekTask[];
  lists: List[];
  columns: Column[];
  today: string;
  /** The open tasks after this week. */
  later: { count: number; next: string | null };
  notes: DayNote[];
};

/** The circle and the title, small enough to see the days below. */
function createChip(row: HTMLElement) {
  const chip = document.createElement("div");
  chip.className =
    "flex max-w-64 items-start gap-2.5 rounded-lg bg-card py-2 pr-4 pl-3";
  chip.append(
    ...["[role=checkbox]", "[role=button]"].map(
      (part) => row.querySelector(part)!.cloneNode(true) as HTMLElement,
    ),
  );
  chip.lastElementChild!.classList.add("line-clamp-2");
  return chip;
}

/** Seven days, one of them open. The address says which. */
export function Week({
  dates,
  tasks: savedTasks,
  notes,
  lists,
  columns,
  today,
  later,
}: WeekProps) {
  const [tasks, showMoves] = useOptimistic(savedTasks, applyMoves<WeekTask>);
  const [, startMove] = useServerChange();
  const moveTasks = useMoveTasks(today);
  const days = groupByDay(tasks, dates, today);
  const openDate = getOpenDay(dates, useSearchParams().get("day"), today);
  const shown = useMemo(() => ({ tasks, openDate }), [tasks, openDate]);
  // Nothing should move before the user opens a day.
  const [moved, setMoved] = useState(false);

  const week = useRef<HTMLDivElement>(null);
  const [draggedId, setDraggedId] = useState<string>();
  const [dropDate, setDropDate] = useState<string>();

  function handleMove(moved: Task[], date: string | null) {
    startMove(async () => {
      showMoves(moved.map(({ id }) => ({ id, dueDate: date })));
      await moveTasks(moved, date);
    });
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>, task: Task) {
    const row = event.currentTarget;
    startDrag<string>(event.nativeEvent, row, {
      name: `circle-${task.id}`,
      root: week.current!,
      createCopy: () => createChip(row),
      findTarget: ({ x, y }) => {
        const date = document
          .elementFromPoint(x, y)
          ?.closest<HTMLElement>("[data-date]")?.dataset.date;
        // The open day already shows the task, and a day in the past is over.
        return date && date !== openDate && date >= today ? date : undefined;
      },
      onTarget: (date) => {
        setDraggedId(task.id);
        setDropDate(date);
      },
      onEnd: (date) =>
        flushSync(() => {
          setDraggedId(undefined);
          setDropDate(undefined);
          if (date) {
            handleMove([task], date);
          }
        }),
    });
  }

  // The same weekday in another week, or today in this one.
  function getHrefInWeek(offset: number) {
    const inThisWeek = dates.includes(addDays(today, -offset));
    return getDayHref(inThisWeek ? today : addDays(openDate, offset), today);
  }

  return (
    <>
      <header className="mb-3 flex items-center gap-1 md:mb-2.5">
        <WeekLink
          label="Previous week"
          href={getHrefInWeek(-7)}
          transitionTypes={[EARLIER_WEEK]}
        >
          <ChevronLeftIcon />
        </WeekLink>
        <WeekLink
          label="Next week"
          href={getHrefInWeek(7)}
          transitionTypes={[LATER_WEEK]}
        >
          <ChevronRightIcon />
        </WeekLink>
        <h1 className="mr-2 ml-1 truncate text-lg font-semibold tracking-tight">
          {getWeekTitle(dates, today)}
        </h1>
        {openDate !== today && (
          <Link
            href="/week"
            // Another week comes from the side where it lies.
            transitionTypes={
              dates.includes(today)
                ? undefined
                : [today < dates[0] ? EARLIER_WEEK : LATER_WEEK]
            }
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "max-sm:hidden",
            )}
          >
            Today
          </Link>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {dates[0] <= today && (
            <ViewLink
              href={getReviewHref(dates[0], today)}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <LayersIcon />
              <span className="max-sm:sr-only">Review</span>
            </ViewLink>
          )}
          <ViewLink
            href={getMonthHref(openDate.slice(0, 7), today)}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <CalendarDaysIcon />
            <span className="max-sm:sr-only">Month</span>
          </ViewLink>
          <NewTaskButton />
        </div>
      </header>
      <div
        ref={week}
        className="@container/week flex flex-col gap-1 lg:min-h-0 lg:flex-1 lg:flex-row lg:gap-1.5"
      >
        {days.map((day, index) => (
          <ViewTransition
            key={day.date}
            default="none"
            enter={getStripClasses(index)}
            exit={getStripClasses(index)}
          >
            <WeekDay
              day={day}
              earlier={
                day.date === today
                  ? days.flatMap(({ date, open }) => (date < today ? open : []))
                  : []
              }
              note={notes.find((note) => note.day === day.date)}
              lists={lists}
              columns={columns}
              today={today}
              open={day.date === openDate}
              fadeIn={moved}
              isDropTarget={day.date === dropDate}
              draggedId={draggedId}
              onMove={handleMove}
              onPointerDown={handlePointerDown}
              onOpen={() => {
                setMoved(true);
                window.history.replaceState(
                  null,
                  "",
                  getDayHref(day.date, today),
                );
              }}
            />
          </ViewTransition>
        ))}
        <Glide key={dates[0]} within={week} on={shown} />
      </div>
      {later.next && (
        <p className="pt-3 text-sm text-muted-foreground lg:pt-2">
          {later.count === 1 ? "1 task" : `${later.count} tasks`} after this
          week, {later.count > 1 && "the next "}on{" "}
          <Link
            href={getDayHref(later.next, today)}
            transitionTypes={[LATER_WEEK]}
            className="rounded-sm text-foreground underline decoration-foreground/30 underline-offset-3 hover:decoration-foreground"
          >
            {formatDueDate(later.next, today)}
          </Link>
        </p>
      )}
    </>
  );
}

function WeekLink({
  label,
  ...props
}: Pick<
  ComponentProps<typeof Link>,
  "href" | "transitionTypes" | "children"
> & {
  label: string;
}) {
  return (
    <Link
      {...props}
      aria-label={label}
      className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    />
  );
}

/** A strip with the date and a dot for each open task, or all of the day. */
function WeekDay({
  day: { date, overdue, open: openTasks, done },
  earlier,
  note,
  lists,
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
  const listProps = { lists, columns, today, hideDueDate: true };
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
      className="group/day relative flex min-h-12 items-center gap-3 overflow-hidden rounded-xl bg-day-tint px-4 transition-[flex-grow,background-color] duration-travel ease-settle not-data-open:hover:bg-day-line data-drop:bg-day-line data-drop:inset-ring-2 data-drop:inset-ring-day lg:min-w-0 lg:shrink lg:grow lg:basis-0 lg:flex-col lg:items-start lg:gap-0 lg:px-0 data-open:min-h-72 data-open:flex-col data-open:items-stretch data-open:gap-0 data-open:bg-day-open data-open:px-0 data-open:inset-ring data-open:inset-ring-day-line lg:data-open:grow-8"
    >
      <h2 className="group-data-open/day:px-5 group-data-open/day:pt-5 lg:px-2.5 lg:pt-4 lg:group-data-open/day:px-7 lg:group-data-open/day:pt-6 xl:px-3.5 xl:group-data-open/day:px-9">
        <button
          type="button"
          aria-label={name}
          aria-expanded={open}
          aria-controls={open ? contentId : undefined}
          className="flex items-center gap-3 rounded-sm text-left whitespace-nowrap group-data-open/day:cursor-default group-data-open/day:flex-col group-data-open/day:items-start group-data-open/day:gap-2 not-group-data-open/day:after:absolute not-group-data-open/day:after:inset-0 not-group-data-open/day:after:rounded-xl focus-visible:outline-none focus-visible:after:absolute focus-visible:after:inset-0.5 focus-visible:after:rounded-[calc(var(--radius-xl)-2px)] focus-visible:after:border-2 focus-visible:after:border-ring group-data-open/day:focus-visible:after:pointer-events-none lg:flex-col lg:items-start lg:gap-0.5"
          onClick={() => {
            if (!open) {
              onOpen();
            }
          }}
        >
          <span className="text-sm font-semibold text-muted-foreground group-data-open/day:text-lg group-data-open/day:text-foreground">
            {open
              ? `${weekday}, ${month}`
              : isToday
                ? "Today"
                : weekday.slice(0, 3)}
          </span>
          <span
            data-past={date < today ? "" : undefined}
            className="date-number w-9 group-data-open/day:w-auto not-group-data-open/day:data-past:font-normal max-lg:not-group-data-open/day:order-first"
          >
            {day}
          </span>
        </button>
      </h2>
      {open
        ? !note && (
            <NewDayNoteButton
              day={date}
              className="absolute top-4 right-3 lg:top-5 lg:right-5"
            />
          )
        : note && <DayNoteMark className="lg:mx-2.5 lg:mt-1 xl:mx-3.5" />}
      {open ? (
        <div
          id={contentId}
          data-glide-clip=""
          className={cn(
            "px-5 pt-4 pb-6 lg:min-h-0 lg:w-[calc((100cqw-2.25rem)*8/14)] lg:flex-1 lg:overflow-y-auto lg:px-7 lg:pt-6 xl:pr-18 xl:pl-9",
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
                      : "Nothing planned. Add a task, or write one inside a page."}
                </p>
              )
            )}
            {done.length > 0 && (
              <DayTasks title="Done">
                <TaskList tasks={done} {...listProps} />
              </DayTasks>
            )}
          </div>
        </div>
      ) : (
        count > 0 && (
          <Dots
            tasks={[...overdue, ...openTasks]}
            filled={date < today ? count : overdue.length}
            weekday={getWeekday(date)}
          />
        )
      )}
    </section>
  );
}

function DayTasks({
  title,
  titleClassName = "text-muted-foreground",
  action,
  children,
}: {
  title?: string;
  titleClassName?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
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

/** A circle for each open task, like its checkbox. Overdue ones are filled. */
function Dots({
  tasks,
  filled,
  weekday,
}: {
  tasks: Task[];
  filled: number;
  weekday: number;
}) {
  const more = tasks.length - MAX_DOTS;
  return (
    <span
      aria-hidden="true"
      className="ml-auto flex items-center gap-1.5 text-day lg:mt-auto lg:ml-0 lg:flex-col lg:items-start lg:px-2.5 lg:pb-4 xl:px-3.5"
    >
      {more > 0 && (
        <span className="text-xs font-semibold tabular-nums">+{more}</span>
      )}
      {tasks.slice(0, MAX_DOTS).map(({ id }, index) => (
        <span
          key={id}
          data-glide={`circle-${id}`}
          // It keeps its color while it goes somewhere else.
          data-weekday={weekday}
          className={cn(
            "size-2.5 rounded-full border-2 border-current text-day",
            index < filled && "bg-current",
          )}
        />
      ))}
    </span>
  );
}
