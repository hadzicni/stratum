"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { RepeatIcon } from "lucide-react";

import { moveOnBoardAction, setTaskCompletedAction } from "@/app/actions";
import { DayTag } from "@/components/day-tag";
import { PageIcon } from "@/components/page-icon";
import { StepCount } from "@/components/step-count";
import { TaskDialog } from "@/components/task-dialog";
import { TaskMenu, type BoardActions } from "@/components/task-menu";
import { TaskNotes } from "@/components/task-notes";
import { Checkbox } from "@/components/ui/checkbox";
import { ViewLink } from "@/components/view-link";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import {
  getColumn,
  isInProgress,
  type Column,
  type ColumnId,
} from "@/lib/board";
import { formatDueDate, formatShortDate } from "@/lib/due-date";
import { useIsFoundTask } from "@/lib/found-task";
import { getPageTitle } from "@/lib/page-tree";
import { pause } from "@/lib/motion";
import { getRepeatLabel } from "@/lib/repeat";
import { useDeleteTask } from "@/lib/use-delete-task";
import { useDuplicateTask } from "@/lib/use-duplicate-task";
import { useMoveTasks } from "@/lib/use-move-tasks";
import { cn } from "@/lib/utils";
import { getWeekday } from "@/lib/week";
import { useServerChange } from "@/lib/use-server-change";

export type TaskItemProps = {
  /** With the completion day, completed tasks show it instead of the due date. */
  task: Task & { completedOn?: string | null; page?: ListedTask["page"] };
  lists: List[];
  columns: Column[];
  today: string;
  /** Hidden where the surrounding page already shows it. */
  hideDueDate?: boolean;
  hideList?: boolean;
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

export function TaskItem({
  task,
  lists,
  columns,
  today,
  hideDueDate,
  hideList,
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
  const deleteTask = useDeleteTask();
  const moveTasks = useMoveTasks(today);
  const duplicate = useDuplicateTask();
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

  function handleToggle(next: boolean) {
    startToggle(async () => {
      showColumn(getColumn({ ...task, completedAt: next ? new Date() : null }));
      // It leaves once it was seen how it got done, not before.
      await Promise.all([
        setTaskCompletedAction(id, next),
        pause(next ? CHECK_OFF_MS : 0),
      ]);
    });
  }

  function handleColumn(to: ColumnId) {
    if (board) {
      board.onColumn(to);
      return;
    }
    startToggle(async () => {
      showColumn(to);
      await moveOnBoardAction({ id, column: to });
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
      startMove(() => moveTasks([task], date));
    }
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
      onClick={handleClick}
      onPointerDown={onPointerDown && handlePointerDown}
      className={cn(
        "group/task @container/task relative flex items-start gap-0.5 rounded-lg",
        board
          ? // What is being done lies on top, and what is done sinks back.
            "bg-card py-2.5 pr-1.5 pl-3 shadow-card transition-[box-shadow] duration-quick select-none in-data-doing:bg-card-doing in-data-doing:shadow-resting in-data-[column=done]:bg-card/60 in-data-[column=done]:shadow-none has-[[role=button]:focus-visible]:outline-2 has-[[role=button]:focus-visible]:-outline-offset-2 has-[[role=button]:focus-visible]:outline-ring data-picked:inset-ring data-picked:inset-ring-foreground/60 compact:py-1.5 compact:text-sm"
          : "px-2 py-2 transition-colors focus-within:bg-muted hover:bg-muted compact:py-1",
        // The actions lie beside the column where there is room for them.
        !board && "xl:pointer-fine:-mr-7.5",
        found && "bg-accent",
        busy && "opacity-50",
        // It has become the dialog.
        open && "opacity-0",
        readOnly ? "hover:bg-transparent" : "cursor-pointer",
        // On the board only the room where it will land.
        dragged && (board ? "bg-gap shadow-none *:invisible" : "opacity-40"),
      )}
    >
      <div
        className={cn("min-w-0 flex-1 space-y-0.5", board ? "mr-1.5" : "mr-1")}
      >
        <div className="flex items-start gap-3">
          <Checkbox
            className={cn(
              "mt-0.5",
              // Loud only while it is new.
              board &&
                "in-data-[column=done]:before:bg-day-line in-data-[column=done]:data-checked:border-transparent in-data-[column=done]:data-checked:text-day",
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
                  "data-weekday": date && getWeekday(date),
                  "data-doing": inProgress ? "" : undefined,
                  checked: completed,
                  onCheckedChange: handleToggle,
                })}
            disabled={busy || readOnly}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-x-4 @md/task:flex-row @md/task:items-baseline @md/task:justify-between">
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
                board && "mr-6 line-clamp-3 outline-none pointer-coarse:mr-7",
                board && !completed && "font-medium",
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
                    "mt-0.5 overflow-x-clip @md/task:mr-8 compact:mt-0"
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
                    <span className="sr-only">Completed </span>
                    {day}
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
                <StepCount
                  steps={task.steps}
                  weekday={date ? getWeekday(date) : null}
                />
              )}
              {list && !hideList && (
                <span
                  className={cn(
                    "truncate",
                    // A percentage needs a line that does not shrink to fit.
                    board ? "max-w-2/5 shrink-0 @md/task:max-w-32" : "min-w-8",
                  )}
                >
                  {list.name}
                </span>
              )}
              {page && (
                <ViewLink
                  href={`/pages/${page.id}`}
                  draggable={false}
                  className={cn(
                    "relative flex items-center gap-1 rounded-sm transition-colors after:absolute after:-inset-1 hover:text-foreground [&_svg]:size-3.5",
                    // Of the page, the icon is enough.
                    board ? "min-w-4.5" : "min-w-10",
                  )}
                >
                  <PageIcon icon={page.icon} />
                  <span
                    className={cn(
                      "truncate",
                      board && "@max-[17rem]/task:sr-only",
                    )}
                  >
                    {getPageTitle(page)}
                  </span>
                </ViewLink>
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
        onDelete={handleDelete}
      />
      <TaskDialog
        open={open}
        onOpenChange={setOpen}
        finalFocus={titleRef}
        card={row}
        task={task}
        lists={lists}
        columns={columns}
        today={today}
        onColumn={handleColumn}
        onDelete={handleDelete}
      />
    </Element>
  );
}
