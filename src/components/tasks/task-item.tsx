"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { RepeatIcon } from "lucide-react";

import { moveOnBoardAction, setTaskCompletedAction } from "@/actions/tasks";
import { PageIcon } from "@/components/pages/page-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { DayTag } from "@/components/shared/day-tag";
import { ViewLink } from "@/components/shared/view-link";
import { WaitingTag } from "@/components/tasks/dependencies";
import { PriorityTag } from "@/components/tasks/priority-mark";
import { StepCount } from "@/components/tasks/step-count";
import { TaskDialog } from "@/components/tasks/task-dialog";
import { TaskMenu, type BoardActions } from "@/components/tasks/task-menu";
import { TaskNotes } from "@/components/tasks/task-notes";
import { Checkbox } from "@/components/ui/checkbox";
import type { ProjectSummary } from "@/db/projects";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/task-queries";
import { useChangeTasks } from "@/hooks/use-change-tasks";
import { useDeleteTask } from "@/hooks/use-delete-task";
import { useDuplicateTask } from "@/hooks/use-duplicate-task";
import { useServerChange } from "@/hooks/use-server-change";
import { useWaitingNotice } from "@/hooks/use-waiting-notice";
import { formatDueDate, formatShortDate } from "@/lib/dates/due-date";
import { getRepeatLabel } from "@/lib/dates/repeat";
import { getWeekday } from "@/lib/dates/week";
import { pause } from "@/lib/motion/motion";
import { getPageTitle } from "@/lib/pages/page-tree";
import {
  getColumn,
  isInProgress,
  type Column,
  type ColumnId,
} from "@/lib/tasks/board";
import { useIsFoundTask } from "@/lib/tasks/found-task";
import type { Priority } from "@/lib/tasks/priority";
import { cn } from "@/lib/utils";

export type TaskItemProps = {
  /** With the completion day, completed tasks show it instead of the due date. */
  task: Task &
    Partial<Pick<ListedTask, "page" | "waitsFor" | "neededFor">> & {
      completedOn?: string | null;
    };
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
  /** Hidden where the surrounding page already shows it. */
  hideDueDate?: boolean;
  hideList?: boolean;
  hideProject?: boolean;
  /** Outside of a list. */
  as?: "li" | "div";
  readOnly?: boolean;
  /** Replaces deleting the task right away. */
  onDelete?: () => void;
  /** Called when the task is being deleted, to hide it at once. */
  onRemove?: () => void;
  /** Replaces moving the task, to show it on its new date at once. */
  onMove?: (task: Task, date: string | null) => void;
  /** Shows the task as a card on the board. */
  board?: BoardActions;
  /** Makes the task draggable. Called when a pointer goes down on it. */
  onPointerDown?: (event: PointerEvent<HTMLElement>, task: Task) => void;
  /** While it is dragged, it only holds its place. */
  dragged?: boolean;
};

/** How long a task stays after it was checked, to see the mark being drawn. */
const CHECK_OFF_MS = 440;

// Shown while pointing at the task or moving through it with the keyboard.
const actionClass =
  "opacity-0 group-focus-within/task:opacity-100 group-hover/task:opacity-100 aria-expanded:opacity-100 pointer-coarse:size-8 pointer-coarse:opacity-100";

const MENU = "[aria-haspopup=menu]";

/** The rows that can have the focus. A copy that only fades out is inert. */
const findRows = (selector = "[data-task-row]") =>
  [...document.querySelectorAll<HTMLElement>(selector)].filter(
    (row) => row.checkVisibility() && !row.closest("[inert]"),
  );

/**
 * Gives the focus to the same task somewhere else, or to the next one, when a row that
 * has it leaves. Otherwise the keyboard would start at the top of the page again.
 * Returns what to call before the menu changes the task, since its button cannot keep
 * the focus while the row is busy.
 */
function useKeptFocus(row: RefObject<HTMLElement | null>, busy: boolean) {
  const changing = useRef(false);

  // The button gets it back if the task is still in its row.
  useEffect(() => {
    if (!busy && changing.current) {
      changing.current = false;
      if (document.activeElement === document.body) {
        row.current?.querySelector<HTMLElement>(MENU)?.focus();
      }
    }
  }, [row, busy]);

  useLayoutEffect(() => {
    const element = row.current!;
    // The menu has given the focus back, so the row still has it.
    const handleFocus = () => {
      changing.current = false;
    };
    element.addEventListener("focusin", handleFocus);
    return () => {
      element.removeEventListener("focusin", handleFocus);
      const focused = element.contains(document.activeElement)
        ? document.activeElement!
        : undefined;
      if (!focused && !changing.current) {
        return;
      }
      const part =
        changing.current || focused?.matches(MENU)
          ? MENU
          : focused?.matches("[role=checkbox]")
            ? "[role=checkbox]"
            : "[role=button]";
      const rows = findRows();
      const index = rows.indexOf(element);
      const near = [
        ...rows.slice(index + 1),
        ...rows.slice(0, Math.max(index, 0)).reverse(),
      ];
      requestAnimationFrame(() => {
        // It is still there if Next.js only hides the view.
        if (element.isConnected || document.activeElement !== document.body) {
          return;
        }
        const [same] = findRows(`[data-task-id="${element.dataset.taskId}"]`);
        (same ?? near.find((row) => row.isConnected))
          ?.querySelector<HTMLElement>(part)
          ?.focus({ preventScroll: true });
      });
    };
  }, [row]);

  return () => {
    changing.current = true;
  };
}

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
      onBoard ? "min-w-4.5 shrink-99" : "min-w-10",
    )}
  >
    {icon}
    <span className={cn("truncate", onBoard && "@max-[17rem]/task:sr-only")}>
      {children}
    </span>
  </ViewLink>
);

export function TaskItem({
  task,
  lists,
  projects,
  columns,
  today,
  hideDueDate,
  hideList,
  hideProject,
  as: Element = "li",
  readOnly,
  onDelete,
  onRemove,
  onMove,
  board,
  onPointerDown,
  dragged,
}: TaskItemProps) {
  const { id, title, dueDate, page } = task;
  const list = lists.find((list) => list.id === task.listId);
  const project = projects.find((project) => project.id === task.projectId);
  const deleteTask = useDeleteTask();
  const changeTasks = useChangeTasks({ today, lists, projects, columns });
  const duplicate = useDuplicateTask();
  const sayWaiting = useWaitingNotice();
  const titleId = useId();
  const [column, showColumn] = useOptimistic(getColumn(task));
  const [, startToggle] = useServerChange();
  const [deleting, startDelete] = useServerChange();
  const [moving, startMove] = useServerChange();
  const busy = deleting || moving;
  const [open, setOpen] = useState(false);
  const titleRef = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLDivElement & HTMLLIElement>(null);
  const found = useIsFoundTask(id, row);
  const keepFocus = useKeptFocus(row, busy);
  const completed = column === "done";
  const inProgress = isInProgress(column);
  const overdue = !completed && dueDate !== null && dueDate < today;
  // Known before the server has answered, where it is shown at all.
  const completedOn = completed
    ? (task.completedOn ?? (task.completedOn === null ? today : null))
    : null;
  const date = completedOn ?? dueDate;
  const day = date === today ? "Today" : date && formatDueDate(date, today);
  // Once it is late or done, only the day matters.
  const time = completed || overdue || !dueDate ? null : task.dueTime;
  const selecting = board?.selected !== undefined;
  // On the board, only what is due today has a color.
  const dueToday = !!board && !completed && dueDate === today;
  const weekday = date && (!board || dueToday) ? getWeekday(date) : undefined;

  function handleToggle(next: boolean) {
    startToggle(async () => {
      showColumn(getColumn({ ...task, completedAt: next ? new Date() : null }));
      // It leaves once it was seen how it got done, not before.
      const [blockers] = await Promise.all([
        setTaskCompletedAction(id, next),
        pause(next ? CHECK_OFF_MS : 0),
      ]);
      sayWaiting(task, blockers);
    });
  }

  function handleColumn(to: ColumnId) {
    if (board) {
      board.onColumn(to);
      return;
    }
    startToggle(async () => {
      showColumn(to);
      sayWaiting(task, await moveOnBoardAction({ id, column: to }));
    });
  }

  function handleDelete() {
    if (onDelete) {
      onDelete();
      return;
    }
    if (!board) {
      keepFocus();
    }
    startDelete(async () => {
      onRemove?.();
      await deleteTask(task);
    });
  }

  function handleMove(date: string | null) {
    if (!board) {
      keepFocus();
    }
    if (onMove) {
      onMove(task, date);
    } else {
      startMove(() => changeTasks([task], { dueDate: date }));
    }
  }

  function handlePriority(priority: Priority) {
    if (board) {
      board.onPriority(priority);
      return;
    }
    keepFocus();
    startMove(() => changeTasks([task], { priority }));
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    const target = event.target as Element;
    if (
      !busy &&
      // Pointers in the menu and the dialog also arrive here.
      event.currentTarget.contains(target) &&
      !target.closest("a, button, input, [role=checkbox]")
    ) {
      onPointerDown?.(event, task);
    }
  }

  function handleTitleKey(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (selecting) {
        board.onSelect(event.shiftKey);
      } else {
        setOpen(true);
      }
    }
  }

  /** Opens the task, unless the click was for something inside it. */
  function handleClick(event: MouseEvent<HTMLElement>) {
    const target = event.target as Element;
    if (
      !readOnly &&
      // Clicks in the menu and the dialog also arrive here.
      event.currentTarget.contains(target) &&
      !target.closest("a, button, input, [role=checkbox]")
    ) {
      if (
        board &&
        (selecting || event.metaKey || event.ctrlKey || event.shiftKey)
      ) {
        board.onSelect(event.shiftKey);
      } else {
        setOpen(true);
      }
    }
  }

  return (
    <Element
      ref={row}
      data-task-row=""
      data-task-id={id}
      data-glide={`task-${id}`}
      data-dragged={dragged ? "" : undefined}
      data-picked={board?.selected ? "" : undefined}
      data-weekday={dueToday ? weekday : undefined}
      onClick={handleClick}
      onPointerDown={onPointerDown && handlePointerDown}
      className={cn(
        "group/task @container/task relative flex items-start gap-0.5 rounded-lg",
        board
          ? // Tasks lie on each other like layers, and what is done is only a line.
            "rounded-[0.25rem] bg-layer py-3 pr-1.5 pl-3 transition-colors select-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent in-data-[column=done]:rounded-lg in-data-[column=done]:bg-transparent in-data-[column=done]:py-1.5 in-data-[column=done]:pl-1 in-data-[column=done]:hover:bg-layer has-[[role=button]:focus-visible]:outline-2 has-[[role=button]:focus-visible]:-outline-offset-2 has-[[role=button]:focus-visible]:outline-ring data-picked:inset-ring data-picked:inset-ring-foreground/60 data-weekday:bg-day-tint data-weekday:hover:bg-day-line compact:py-1.5 compact:text-sm"
          : "px-2 py-2 transition-colors focus-within:bg-muted hover:bg-muted compact:py-1",
        // The actions lie beside the column where there is room for them.
        !board && "xl:pointer-fine:-mr-7.5",
        found && "bg-accent",
        busy && "opacity-50",
        // It has become the dialog.
        open && "opacity-0",
        readOnly ? "hover:bg-transparent" : "cursor-pointer",
        // On the board only the room where it will land.
        dragged && (board ? "bg-gap! *:invisible" : "opacity-40"),
      )}
    >
      <div
        className={cn("min-w-0 flex-1 space-y-0.5", board ? "mr-1.5" : "mr-1")}
      >
        <div className="flex items-start gap-3">
          <Checkbox
            className={cn(
              "mt-0.5 in-data-finished:before:bg-day-line in-data-finished:data-checked:border-transparent in-data-finished:data-checked:text-day",
              board &&
                "bg-transparent not-data-weekday:not-data-checked:border-muted-foreground/80 not-data-weekday:not-data-checked:before:bg-muted-foreground in-data-[column=done]:before:bg-secondary in-data-[column=done]:data-checked:border-transparent in-data-[column=done]:data-checked:text-muted-foreground",
            )}
            // In the week, it is also the dot of the task on its strip.
            data-glide={board ? undefined : `circle-${id}`}
            aria-labelledby={titleId}
            {...(selecting
              ? {
                  // It has no color, since it says nothing about the task now.
                  "aria-description": "Selected",
                  checked: board.selected,
                  onCheckedChange: () => board.onSelect(),
                }
              : {
                  "data-weekday": weekday,
                  "data-doing": inProgress ? "" : undefined,
                  checked: completed,
                  onCheckedChange: handleToggle,
                })}
            disabled={busy || readOnly}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-x-4 in-data-[column=done]:flex-row in-data-[column=done]:items-baseline in-data-[column=done]:justify-between @md/task:flex-row @md/task:items-baseline @md/task:justify-between">
            <span
              ref={titleRef}
              id={titleId}
              // Not a real button, so that a task can also be dragged by its title.
              {...(!readOnly && {
                role: "button",
                tabIndex: 0,
                "aria-haspopup": "dialog",
                onKeyDown: handleTitleKey,
              })}
              className={cn(
                "min-w-0 rounded-sm wrap-anywhere transition-colors",
                // The card shows the focus.
                board &&
                  "mr-6 line-clamp-3 outline-none in-data-[column=done]:mr-0 pointer-coarse:mr-7",
                dueToday && "font-medium",
                completed && "text-muted-foreground",
              )}
            >
              <span className="crossed-out" data-done={completed || undefined}>
                {title}
              </span>
            </span>
            <span
              className={cn(
                "flex min-w-0 gap-x-2.5 text-sm whitespace-nowrap text-muted-foreground empty:hidden",
                board
                  ? // In one line with the title, it leaves room for the actions.
                    "mt-0.5 overflow-x-clip in-data-[column=done]:mr-1 in-data-[column=done]:shrink-0 in-data-[column=done]:*:not-first:hidden @md/task:mr-8 pointer-coarse:in-data-[column=done]:mr-8 pointer-fine:in-data-[column=done]:group-focus-within/task:invisible pointer-fine:in-data-[column=done]:group-hover/task:invisible compact:mt-0"
                  : "flex-wrap @md/task:max-w-3/5 @md/task:shrink-0 @md/task:flex-nowrap @md/task:justify-end",
              )}
            >
              {overdue ? (
                <span className="font-medium text-overdue">
                  {!hideDueDate && "Overdue, "}
                  {formatShortDate(dueDate, today)}
                </span>
              ) : (
                date &&
                (hideDueDate ? (
                  time && <DayTag date={date}>{time}</DayTag>
                ) : board && completedOn ? (
                  <span>
                    <span className="sr-only">Completed {day}</span>
                    {/* It is there for seven days, so the weekday is enough. */}
                    <span aria-hidden="true">{day?.split(",")[0]}</span>
                  </span>
                ) : board ? (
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
              {inProgress && !board && (
                <span className="font-medium text-foreground">
                  {columns.find(({ id }) => id === column)?.title}
                </span>
              )}
              {task.priority > 0 && (
                <PriorityTag priority={task.priority} done={completed} />
              )}
              {!completed && task.waitsFor && (
                <WaitingTag waitsFor={task.waitsFor} onBoard={!!board} />
              )}
              {task.repeat && (
                <span
                  title={getRepeatLabel(task.repeat)}
                  className="flex items-center gap-1"
                >
                  <RepeatIcon aria-hidden="true" className="size-3.5" />
                  <span className={cn(board && "sr-only")}>
                    {getRepeatLabel(task.repeat)}
                  </span>
                </span>
              )}
              {task.steps.length > 0 && (
                <StepCount steps={task.steps} weekday={weekday} />
              )}
              {list && !hideList && (
                <span
                  className={cn(
                    "truncate",
                    // A percentage needs a line that does not shrink to fit.
                    board ? "max-w-2/5 min-w-6 @md/task:max-w-32" : "min-w-8",
                  )}
                >
                  {list.name}
                </span>
              )}
              {project && !hideProject && (
                <PlaceLink
                  href={`/projects/${project.id}`}
                  icon={<ProjectIcon icon={project.icon} />}
                  onBoard={!!board}
                >
                  {project.name}
                </PlaceLink>
              )}
              {/* The notes of its project are where that leads to. */}
              {page && page.id !== project?.pageId && (
                <PlaceLink
                  href={`/pages/${page.id}`}
                  icon={<PageIcon icon={page.icon} />}
                  onBoard={!!board}
                >
                  {getPageTitle(page)}
                </PlaceLink>
              )}
            </span>
          </span>
        </div>
        {task.notes && (
          <TaskNotes
            notes={task.notes}
            className={cn(
              board &&
                "line-clamp-2 in-data-[column=done]:hidden compact:hidden",
            )}
          />
        )}
      </div>
      <TaskMenu
        task={task}
        today={today}
        className={cn(
          actionClass,
          (readOnly || selecting) && "invisible",
          // The line below the title may use all of the width.
          board && "absolute top-1.5 right-1.5 compact:top-0.5",
        )}
        disabled={busy}
        columns={columns}
        column={column}
        onColumn={handleColumn}
        board={board}
        onEdit={() => setOpen(true)}
        onDuplicate={() => startToggle(() => duplicate(task))}
        onMove={handleMove}
        onPriority={handlePriority}
        onDelete={handleDelete}
      />
      <TaskDialog
        open={open}
        onOpenChange={setOpen}
        finalFocus={titleRef}
        card={row}
        task={task}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
        onColumn={handleColumn}
        onDelete={handleDelete}
      />
    </Element>
  );
}
