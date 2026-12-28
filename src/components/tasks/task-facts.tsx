import type { ComponentProps, ReactNode } from "react";
import { PaperclipIcon, RepeatIcon } from "lucide-react";

import { PageIcon } from "@/components/pages/page-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { useDatePreferences } from "@/components/shared/date-preferences";
import { DayTag } from "@/components/shared/day-tag";
import { ViewLink } from "@/components/shared/view-link";
import { WaitingTag } from "@/components/tasks/dependencies";
import { PriorityTag } from "@/components/tasks/priority-mark";
import { StepCount } from "@/components/tasks/step-count";
import type { TaskItemProps } from "@/components/tasks/task-item";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import { formatDueDate, formatShortDate } from "@/lib/dates/due-date";
import { getRepeatLabel } from "@/lib/dates/repeat";
import { writeTime } from "@/lib/dates/today";
import { getPageTitle } from "@/lib/pages/page-tree";
import { cn } from "@/lib/utils";

/** Leads to the project or page that a task belongs to. */
const PlaceLink = ({
  href,
  icon,
  onBoard,
  children,
}: {
  href: ComponentProps<typeof ViewLink>["href"];
  icon: ReactNode;
  onBoard: boolean;
  children: string;
}) => (
  <ViewLink
    href={href}
    draggable={false}
    className={cn(
      "relative flex items-center gap-1 rounded-sm transition-colors after:absolute after:-inset-1 hover:text-foreground [&_svg]:size-3.5 [&_svg]:shrink-0",
      // There, the icon is enough.
      // It also makes room for the name of the list first.
      onBoard ? "max-w-2/5 @md/task:max-w-32" : "min-w-10",
    )}
  >
    {icon}
    <span className={cn("truncate", onBoard && "@max-[17rem]/task:sr-only")}>
      {children}
    </span>
  </ViewLink>
);

/** The line below the title of a task, or next to it: its date first, and where it belongs. */
export function TaskFacts({
  task,
  list,
  project,
  status,
  today,
  date,
  weekday,
  completed,
  completedOn,
  overdue,
  dueToday,
  onBoard,
  hideDueDate,
  hideProject,
}: {
  task: TaskItemProps["task"];
  list?: List;
  project?: ProjectSummary;
  /** The name of the status, if the task is in progress. */
  status?: string;
  today: string;
  /** The day it was completed on, or else the one it is due. */
  date: string | null;
  weekday?: number;
  completed: boolean;
  completedOn: string | null;
  overdue: boolean;
  dueToday: boolean;
  onBoard: boolean;
  hideDueDate?: boolean;
  hideProject?: boolean;
}) {
  const { clock } = useDatePreferences();
  const { dueDate, page } = task;
  const day = date === today ? "Today" : date && formatDueDate(date, today);
  // Once it is late or done, only the day matters.
  const time =
    completed || overdue || !dueDate || !task.dueTime
      ? null
      : writeTime(task.dueTime, clock);

  return (
    <span
      className={cn(
        "flex min-w-0 gap-x-2.5 text-sm whitespace-nowrap text-muted-foreground empty:hidden",
        onBoard
          ? // In one line with the title, it leaves room for the actions.
            // What has no room goes to a second line that is not there, so that nothing is cut
            // in the middle. With the focus on a link, it is.
            "mt-0.5 h-[1lh] flex-wrap overflow-clip focus-within:h-auto in-data-[column=done]:mr-1 in-data-[column=done]:shrink-0 in-data-[column=done]:*:not-first:hidden @md/task:mr-8 @md/task:h-auto @md/task:max-w-3/5 @md/task:shrink-0 @md/task:flex-nowrap pointer-coarse:in-data-[column=done]:mr-8 pointer-fine:in-data-[column=done]:group-focus-within/task:invisible pointer-fine:in-data-[column=done]:group-hover/task:invisible compact:mt-0"
          : "flex-wrap @md/task:max-w-3/5 @md/task:shrink-0 @md/task:flex-nowrap @md/task:justify-end",
      )}
    >
      {overdue ? (
        <span className="font-medium text-overdue">
          {!hideDueDate && "Overdue, "}
          {formatShortDate(dueDate!, today)}
        </span>
      ) : (
        date &&
        (hideDueDate ? (
          time && <DayTag date={date}>{time}</DayTag>
        ) : onBoard && completedOn ? (
          <span>
            <span className="sr-only">Completed {day}</span>
            {/* It is there for seven days, so the weekday is enough. */}
            <span aria-hidden="true">{day?.split(",")[0]}</span>
          </span>
        ) : onBoard ? (
          <span className={cn(dueToday && "font-medium text-day")}>
            {[day, time].filter(Boolean).join(", ")}
          </span>
        ) : (
          <DayTag date={date}>
            {completedOn
              ? `Completed ${date === today ? "today" : day}`
              : [day, time].filter(Boolean).join(", ")}
          </DayTag>
        ))
      )}
      {status !== undefined && !onBoard && (
        <span className="font-medium text-foreground">{status}</span>
      )}
      {task.priority > 0 && (
        <PriorityTag priority={task.priority} done={completed} />
      )}
      {!completed && task.waitsFor && (
        <WaitingTag waitsFor={task.waitsFor} onBoard={onBoard} />
      )}
      {task.repeat && (
        <span
          title={getRepeatLabel(task.repeat)}
          className="flex items-center gap-1"
        >
          <RepeatIcon aria-hidden="true" className="size-3.5" />
          <span className={cn(onBoard && "sr-only")}>
            {getRepeatLabel(task.repeat)}
          </span>
        </span>
      )}
      {task.steps.length > 0 && (
        <StepCount steps={task.steps} weekday={weekday} />
      )}
      {task.files.length > 0 && (
        <span className="flex items-center gap-1 tabular-nums">
          <PaperclipIcon aria-hidden="true" className="size-3.5" />
          {task.files.length}
          <span className="sr-only">
            {task.files.length === 1 ? " file" : " files"}
          </span>
        </span>
      )}
      {list && (
        <span
          className={cn(
            "truncate",
            // A percentage needs a line that does not shrink to fit.
            onBoard ? "max-w-2/5 min-w-6 @md/task:max-w-32" : "min-w-8",
          )}
        >
          {list.name}
        </span>
      )}
      {project && !hideProject && (
        <PlaceLink
          href={`/projects/${project.id}`}
          icon={<ProjectIcon icon={project.icon} />}
          onBoard={onBoard}
        >
          {project.name}
        </PlaceLink>
      )}
      {/* The notes of its project are where that leads to. */}
      {page && page.id !== project?.pageId && (
        <PlaceLink
          href={`/pages/${page.id}`}
          icon={<PageIcon icon={page.icon} />}
          onBoard={onBoard}
        >
          {getPageTitle(page)}
        </PlaceLink>
      )}
    </span>
  );
}
