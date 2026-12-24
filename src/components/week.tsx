"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { NewTaskButton } from "@/components/new-task";
import { TaskList } from "@/components/task-list";
import { buttonVariants } from "@/components/ui/button";
import type { List } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import { formatDueDate, formatLongDate, getDayParts } from "@/lib/due-date";
import { cn } from "@/lib/utils";
import {
  addDays,
  getDayHref,
  getOpenDay,
  getWeekday,
  getWeekTitle,
  type Day,
} from "@/lib/week";

const MAX_DOTS = 6;

type WeekProps = {
  days: Day<ListedTask & { completedOn: string | null }>[];
  lists: List[];
  today: string;
  /** The open tasks after this week. */
  later: { count: number; next: string | null };
};

/** Seven days, one of them open. The address says which. */
export function Week({ days, lists, today, later }: WeekProps) {
  const dates = days.map(({ date }) => date);
  const openDate = getOpenDay(dates, useSearchParams().get("day"), today);
  // Nothing should move before the user opens a day.
  const [moved, setMoved] = useState(false);

  // The same weekday in another week, or today in this one.
  function getHrefInWeek(offset: number) {
    const inThisWeek = dates.includes(addDays(today, -offset));
    return getDayHref(inThisWeek ? today : addDays(openDate, offset), today);
  }

  return (
    <>
      <header className="mb-3 flex items-center gap-1 md:mb-2.5">
        <WeekLink label="Previous week" href={getHrefInWeek(-7)}>
          <ChevronLeftIcon />
        </WeekLink>
        <WeekLink label="Next week" href={getHrefInWeek(7)}>
          <ChevronRightIcon />
        </WeekLink>
        <h1 className="mr-2 ml-1 truncate text-lg font-semibold tracking-tight">
          {getWeekTitle(dates, today)}
        </h1>
        {openDate !== today && (
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "max-sm:hidden",
            )}
          >
            Today
          </Link>
        )}
        <div className="ml-auto">
          <NewTaskButton />
        </div>
      </header>
      <div className="@container/week flex flex-col gap-1 lg:min-h-0 lg:flex-1 lg:flex-row lg:gap-1.5">
        {days.map((day) => (
          <WeekDay
            key={day.date}
            day={day}
            lists={lists}
            today={today}
            open={day.date === openDate}
            fadeIn={moved}
            onOpen={() => {
              setMoved(true);
              window.history.replaceState(
                null,
                "",
                getDayHref(day.date, today),
              );
            }}
          />
        ))}
      </div>
      {later.next && (
        <p className="pt-3 text-sm text-muted-foreground lg:pt-2">
          {later.count === 1 ? "1 task" : `${later.count} tasks`} after this
          week, {later.count > 1 && "the next "}on{" "}
          <Link
            href={getDayHref(later.next, today)}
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
  href,
  children,
}: {
  label: string;
  href: ReturnType<typeof getDayHref>;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    >
      {children}
    </Link>
  );
}

/** A strip with the date and a dot for each open task, or all of the day. */
function WeekDay({
  day: { date, overdue, open: openTasks, done },
  lists,
  today,
  open,
  fadeIn,
  onOpen,
}: {
  day: WeekProps["days"][number];
  lists: List[];
  today: string;
  open: boolean;
  fadeIn: boolean;
  onOpen: () => void;
}) {
  const contentId = useId();
  const isToday = date === today;
  const { day, weekday, month } = getDayParts(date, today);
  const count = overdue.length + openTasks.length;
  const name = [
    isToday && "Today",
    formatLongDate(date),
    count > 0 && `${count} open ${count === 1 ? "task" : "tasks"}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <section
      data-weekday={getWeekday(date)}
      data-open={open ? "" : undefined}
      className="group/day relative flex min-h-12 items-center gap-3 overflow-hidden rounded-xl bg-day-tint px-4 transition-[flex-grow,background-color] duration-400 ease-settle not-data-open:hover:bg-day-line lg:min-w-0 lg:shrink lg:grow lg:basis-0 lg:flex-col lg:items-start lg:gap-0 lg:px-0 data-open:min-h-72 data-open:flex-col data-open:items-stretch data-open:gap-0 data-open:bg-day-open data-open:px-0 data-open:inset-ring data-open:inset-ring-day-line lg:data-open:grow-8"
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
            className="date-number w-9 group-data-open/day:w-auto not-group-data-open/day:data-past:opacity-75 max-lg:not-group-data-open/day:order-first"
          >
            {day}
          </span>
        </button>
      </h2>
      {open ? (
        <div
          id={contentId}
          className={cn(
            "px-5 pt-4 pb-6 lg:min-h-0 lg:w-[calc((100cqw-2.25rem)*8/14)] lg:flex-1 lg:overflow-y-auto lg:px-7 lg:pt-6 xl:pr-18 xl:pl-9",
            fadeIn && "animate-in duration-300 fade-in",
          )}
        >
          <div className="max-w-2xl space-y-6">
            {overdue.length > 0 && (
              <DayTasks title="Left over" titleClassName="text-overdue">
                <TaskList
                  tasks={overdue}
                  lists={lists}
                  today={today}
                  hideDueDate
                />
              </DayTasks>
            )}
            {openTasks.length > 0 ? (
              <DayTasks title={overdue.length > 0 ? "Today" : undefined}>
                <TaskList
                  tasks={openTasks}
                  lists={lists}
                  today={today}
                  hideDueDate
                />
              </DayTasks>
            ) : (
              overdue.length === 0 && (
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
                <TaskList
                  tasks={done}
                  lists={lists}
                  today={today}
                  hideDueDate
                />
              </DayTasks>
            )}
          </div>
        </div>
      ) : (
        count > 0 && (
          <Dots count={count} filled={date < today ? count : overdue.length} />
        )
      )}
    </section>
  );
}

function DayTasks({
  title,
  titleClassName = "text-muted-foreground",
  children,
}: {
  title?: string;
  titleClassName?: string;
  children: ReactNode;
}) {
  return (
    <div>
      {title && (
        <h3 className={cn("mb-1 text-sm font-semibold", titleClassName)}>
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

/** A circle for each open task, like its checkbox. Overdue ones are filled. */
function Dots({ count, filled }: { count: number; filled: number }) {
  return (
    <span
      aria-hidden="true"
      className="ml-auto flex items-center gap-1.5 text-day lg:mt-auto lg:ml-0 lg:flex-col lg:items-start lg:px-2.5 lg:pb-4 xl:px-3.5"
    >
      {count > MAX_DOTS && (
        <span className="text-xs font-semibold tabular-nums">
          +{count - MAX_DOTS}
        </span>
      )}
      {Array.from({ length: Math.min(count, MAX_DOTS) }, (_, index) => (
        <span
          key={index}
          className={cn(
            "size-2.5 rounded-full border-2 border-current",
            index < filled && "bg-current",
          )}
        />
      ))}
    </span>
  );
}
