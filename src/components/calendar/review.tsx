"use client";

import {
  useOptimistic,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  CalendarRangeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";

import { getDayId } from "@/components/completed/done-strips";
import { DayGroup } from "@/components/completed/task-group";
import { Count } from "@/components/shared/count";
import { Glide } from "@/components/shared/glide";
import { ViewLink } from "@/components/shared/view-link";
import { TaskList } from "@/components/tasks/task-list";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks/task-queries";
import { useMoveTasks } from "@/hooks/use-move-tasks";
import { useServerChange } from "@/hooks/use-server-change";
import {
  formatDueDate,
  formatLongDate,
  getDayParts,
} from "@/lib/dates/due-date";
import {
  getRestDate,
  getReviewHref,
  groupReview,
  type ReviewDay,
} from "@/lib/dates/review";
import {
  addDays,
  applyMoves,
  getDayHref,
  getWeekday,
  getWeekNumber,
  getWeekTitle,
} from "@/lib/dates/week";
import type { Column } from "@/lib/tasks/board";
import { cn } from "@/lib/utils";

const moveWeek = (week: string[], days: number) =>
  week.map((date) => addDays(date, days));

/** As many layers fit into a strip. More of them get thinner. */
const MAX_LAYERS = 8;

type DoneTask = ListedTask & { completedOn: string };

/** What got done in a week, what is left of it and what comes next. */
export function Review({
  week,
  done,
  open: savedOpen,
  lists,
  projects,
  columns,
  today,
}: {
  week: string[];
  done: DoneTask[];
  /** All open tasks until the end of the week after. */
  open: ListedTask[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
}) {
  const [open, showMoves] = useOptimistic(savedOpen, applyMoves<ListedTask>);
  const [, startMove] = useServerChange();
  const moveTasks = useMoveTasks(today);
  const root = useRef<HTMLDivElement>(null);

  const isThisWeek = week.includes(today);
  const { done: days, rest, next } = groupReview({ open, done }, week, today);
  const restDate = getRestDate(week, today);
  // On a Monday, the name of the day alone could mean both.
  const restDay = restDate === today ? "today" : formatDueDate(restDate, today);

  function handleMove(tasks: Task[], date: string | null) {
    startMove(async () => {
      showMoves(tasks.map(({ id }) => ({ id, dueDate: date })));
      await moveTasks(tasks, date);
    });
  }

  const listProps = {
    lists,
    projects,
    columns,
    today,
    onMove: (task: Task, date: string | null) => handleMove([task], date),
  };

  return (
    <div ref={root}>
      <header className="mb-8 flex items-center gap-1">
        <div className="mr-auto min-w-0">
          <h1 className="font-title text-title wrap-anywhere">
            {getWeekTitle(week, today)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground md:text-base">
            Week {getWeekNumber(week)}
          </p>
        </div>
        <ViewLink
          href={getDayHref(isThisWeek ? today : week[0], today)}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <CalendarRangeIcon />
          <span className="max-sm:sr-only">Open week</span>
        </ViewLink>
        <Link
          href={getReviewHref(moveWeek(week, -7), today)}
          aria-label="Review of the week before"
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        >
          <ChevronLeftIcon />
        </Link>
        {isThisWeek ? (
          <Button
            variant="ghost"
            size="icon-sm"
            disabled
            aria-label="Review of the week after"
          >
            <ChevronRightIcon />
          </Button>
        ) : (
          <Link
            href={getReviewHref(moveWeek(week, 7), today)}
            aria-label="Review of the week after"
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          >
            <ChevronRightIcon />
          </Link>
        )}
      </header>

      <Layers days={days} today={today} />

      <Part
        title="Done"
        count={done.length}
        empty={
          isThisWeek
            ? "Nothing yet. What you check off this week is kept here."
            : "Nothing was completed in this week."
        }
      >
        {days
          .filter(({ tasks }) => tasks.length > 0)
          .map(({ date, tasks }) => (
            <DayGroup key={date} date={date} today={today} count={tasks.length}>
              <TaskList
                tasks={tasks}
                lists={lists}
                projects={projects}
                columns={columns}
                today={today}
                hideDueDate
              />
            </DayGroup>
          ))}
      </Part>

      <Part
        title={isThisWeek ? "Still open" : "Left over"}
        count={rest.length}
        empty="Nothing is left."
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleMove(rest, restDate)}
          >
            {rest.length > 1
              ? `Move all ${rest.length} to ${restDay}`
              : `Move to ${restDay}`}
          </Button>
        }
      >
        <TaskList tasks={rest} {...listProps} />
      </Part>

      {week[6] >= addDays(today, -7) && (
        <Part
          title={isThisWeek ? "Next week" : "This week"}
          count={next.reduce((sum, { tasks }) => sum + tasks.length, 0)}
          empty="Nothing is planned."
        >
          {next.map(({ date, tasks }) => (
            <DayGroup key={date} date={date} today={today}>
              <TaskList tasks={tasks} {...listProps} hideDueDate />
            </DayGroup>
          ))}
        </Part>
      )}
      <Glide within={root} on={open} />
    </div>
  );
}

function Part({
  title,
  count,
  empty,
  action,
  children,
}: {
  title: string;
  count: number;
  /** Shown instead of the content when there is none. */
  empty: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mt-12">
      <div className="mb-4 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {title}{" "}
          {count > 0 && (
            <span className="ml-0.5 font-normal text-muted-foreground">
              <Count value={count} />
            </span>
          )}
        </h2>
        {count > 0 && action}
      </div>
      {count > 0 ? children : <p className="text-muted-foreground">{empty}</p>}
    </div>
  );
}

/** The strips of the week. Each task that got done is a layer in the one of its day. */
function Layers({
  days,
  today,
}: {
  days: ReviewDay<DoneTask>[];
  today: string;
}) {
  const most = Math.max(MAX_LAYERS, ...days.map(({ tasks }) => tasks.length));
  return (
    <ol aria-label="Done on each day" className="flex gap-1 sm:gap-1.5">
      {days.map(({ date, tasks }, index) => {
        const { weekday, day } = getDayParts(date, today);
        const name = `${formatLongDate(date)}: ${tasks.length} done`;
        const strip = (
          <>
            <span className="sr-only">{name}</span>
            <span
              aria-hidden="true"
              className={cn(
                "flex h-44 flex-col rounded-lg p-1 transition-colors group-hover/strip:bg-day-line sm:h-52 sm:rounded-xl sm:p-1.5",
                date > today ? "bg-day-pale" : "bg-day-tint",
              )}
            >
              <span
                className={cn(
                  "date-number px-0.5 pt-1 sm:px-1.5",
                  date > today && "font-normal",
                )}
              >
                {day}
              </span>
              <span className="mt-2 flex min-h-0 flex-1 flex-col-reverse gap-0.5 sm:gap-0.75">
                {tasks.map(({ id }, layer) => (
                  <span
                    key={id}
                    className="layer min-h-0 rounded-[0.25rem] bg-day/75"
                    style={
                      {
                        flexBasis: `calc(${100 / most}% - 0.1875rem)`,
                        "--layer": index + layer,
                      } as CSSProperties
                    }
                  />
                ))}
              </span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "mt-1.5 block text-center text-xs",
                date === today
                  ? "font-semibold text-day"
                  : "text-muted-foreground",
              )}
            >
              {weekday.slice(0, 3)}
            </span>
          </>
        );
        return (
          <li
            key={date}
            data-weekday={getWeekday(date)}
            title={name}
            className="min-w-0 flex-1"
          >
            {tasks.length > 0 ? (
              <a
                href={`#${getDayId(date)}`}
                className="group/strip block rounded-lg"
              >
                {strip}
              </a>
            ) : (
              strip
            )}
          </li>
        );
      })}
    </ol>
  );
}
