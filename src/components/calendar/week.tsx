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
import { ChevronLeftIcon, ChevronRightIcon, LayersIcon } from "lucide-react";

import { CalendarSwitch } from "@/components/calendar/calendar-switch";
import {
  DayNoteMark,
  DayNoteSheet,
  NewDayNoteButton,
} from "@/components/calendar/day-note";
import { Glide } from "@/components/shared/glide";
import {
  DaysSummary,
  viewHeadClass,
  ViewTools,
} from "@/components/shared/view-head";
import { ViewLink } from "@/components/shared/view-link";
import { TaskList } from "@/components/tasks/task-list";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/task-queries";
import { useMoveTasks } from "@/hooks/use-move-tasks";
import { useServerChange } from "@/hooks/use-server-change";
import {
  formatDueDate,
  formatLongDate,
  getDayParts,
} from "@/lib/dates/due-date";
import { getReviewHref } from "@/lib/dates/review";
import {
  addDays,
  applyMoves,
  getDayHref,
  getOpenDay,
  getWeekday,
  getWeekTitle,
  groupByDay,
  type Day,
} from "@/lib/dates/week";
import { startDrag } from "@/lib/motion/drag";
import type { DayNote } from "@/lib/pages/day-note";
import type { Column } from "@/lib/tasks/board";
import { cn } from "@/lib/utils";

const MAX_SHOWN = 6;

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
  projects: ProjectSummary[];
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
  projects,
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

  const calendar = { current: "week", date: openDate, today } as const;

  return (
    <>
      <header className={viewHeadClass}>
        <div className="mr-auto min-w-0">
          <h1 className="truncate font-title text-title max-sm:text-2xl">
            {getWeekTitle(dates, today)}
          </h1>
          <DaysSummary days={days} />
        </div>
        <ViewTools>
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
          <div className="flex">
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
          </div>
          {dates[0] <= today && (
            <ViewLink
              href={getReviewHref(dates[0], today)}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <LayersIcon />
              <span className="max-sm:sr-only">Review</span>
            </ViewLink>
          )}
          <CalendarSwitch {...calendar} place="head" />
        </ViewTools>
      </header>
      <CalendarSwitch {...calendar} place="row" />
      <div
        ref={week}
        className="@container/week flex gap-1 max-lg:flex-wrap lg:min-h-0 lg:flex-1 lg:flex-row lg:gap-1.5"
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
              projects={projects}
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

/** A strip with the date and its tasks in short, or all of the day. */
function WeekDay({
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

const shortTitleClass =
  "line-clamp-2 min-w-0 text-xs wrap-anywhere hyphens-auto @max-[60rem]/week:hidden";

/**
 * A circle for each open task, like its checkbox, and filled if it is overdue. Where the
 * strips are wide enough, the titles are next to them.
 */
function ShortTasks({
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
