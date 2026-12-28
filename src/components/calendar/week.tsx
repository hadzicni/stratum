"use client";

import {
  useMemo,
  useOptimistic,
  useRef,
  useState,
  ViewTransition,
  type ComponentProps,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon, LayersIcon } from "lucide-react";

import { CalendarSwitch } from "@/components/calendar/calendar-switch";
import { type WeekTask, WeekDay } from "@/components/calendar/week-day";
import { Glide } from "@/components/shared/glide";
import {
  DaysSummary,
  viewHeadClass,
  ViewTools,
} from "@/components/shared/view-head";
import { ViewLink } from "@/components/shared/view-link";
import { buttonVariants } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import { useMoveTasks } from "@/hooks/use-move-tasks";
import { useServerChange } from "@/hooks/use-server-change";
import { formatDueDate } from "@/lib/dates/due-date";
import { getReviewHref } from "@/lib/dates/review";
import {
  addDays,
  applyMoves,
  getDayHref,
  getOpenDay,
  getWeekNumber,
  getWeekTitle,
  groupByDay,
} from "@/lib/dates/week";
import { startDrag } from "@/lib/motion/drag";
import type { DayNote } from "@/lib/pages/day-note";
import type { Column } from "@/lib/tasks/board";
import { cn } from "@/lib/utils";

const EARLIER_WEEK = "earlier-week";
const LATER_WEEK = "later-week";

/** One strip follows the other, and the first is the one that comes in furthest. */
const getStripClasses = (index: number) => ({
  [EARLIER_WEEK]: `strip earlier strip-${6 - index}`,
  [LATER_WEEK]: `strip later strip-${index}`,
  default: "none",
});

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
          <DaysSummary days={days} week={getWeekNumber(dates)} />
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
              href={getReviewHref(dates, today)}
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
