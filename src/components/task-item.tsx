"use client";

import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type DragEvent,
} from "react";
import Link from "next/link";
import { PencilIcon } from "lucide-react";

import {
  deleteTaskAction,
  moveOnBoardAction,
  restoreTaskAction,
  setTaskCompletedAction,
} from "@/app/actions";
import { DayTag } from "@/components/day-tag";
import { PageIcon } from "@/components/page-icon";
import { TaskEditForm } from "@/components/task-edit-form";
import { TaskMenu, type BoardActions } from "@/components/task-menu";
import { TaskNotes } from "@/components/task-notes";
import { useOfferUndo } from "@/components/undo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import { getColumn, type ColumnId } from "@/lib/board";
import { formatDueDate } from "@/lib/due-date";
import { useIsFoundTask } from "@/lib/found-task";
import { getPageTitle } from "@/lib/page-tree";
import { REPEAT_LABELS } from "@/lib/repeat";
import { useMoveTasks } from "@/lib/use-move-tasks";
import { cn } from "@/lib/utils";
import { getWeekday } from "@/lib/week";

export type TaskItemProps = {
  /** With the completion day, completed tasks show it instead of the due date. */
  task: Task & { completedOn?: string | null; page?: ListedTask["page"] };
  lists: List[];
  today: string;
  /** Hidden where the surrounding page already shows it. */
  hideDueDate?: boolean;
  hideList?: boolean;
  /** Outside of a list. */
  as?: "li" | "div";
  readOnly?: boolean;
  /** Replaces deleting the task right away. */
  onDelete?: () => void;
  /** Replaces moving the task, to show it on its new date at once. */
  onMove?: (task: Task, date: string) => void;
  /** Shows the task as a card on the board. */
  board?: BoardActions;
  /** Makes the task draggable. Called without a task when the drag ends. */
  onDrag?: (task?: Task) => void;
};

// What a task belongs to, set apart from its title.
const tagClass = "rounded-md bg-secondary/70 px-1.5";

// Shown while pointing at the task or moving through it with the keyboard.
const actionClass =
  "opacity-0 group-focus-within/task:opacity-100 group-hover/task:opacity-100 aria-expanded:opacity-100 pointer-coarse:size-8 pointer-coarse:opacity-100";

export function TaskItem({
  task,
  lists,
  today,
  hideDueDate,
  hideList,
  as: Element = "li",
  readOnly,
  onDelete,
  onMove,
  board,
  onDrag,
}: TaskItemProps) {
  const { id, title, dueDate, page } = task;
  const list = lists.find((list) => list.id === task.listId);
  const offerUndo = useOfferUndo();
  const moveTasks = useMoveTasks(today);
  const titleId = useId();
  const [column, showColumn] = useOptimistic(getColumn(task));
  const [, startToggle] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [moving, startMove] = useTransition();
  const [dragging, setDragging] = useState(false);
  const busy = deleting || moving;
  const [editing, setEditing] = useState(false);
  // Focused again after editing: the button, or the menu of a card.
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const row = useRef<HTMLDivElement & HTMLLIElement>(null);
  const found = useIsFoundTask(id, row);
  const completed = column === "done";
  const overdue = !completed && dueDate < today;
  const completedOn = completed ? task.completedOn : null;
  const date = completedOn ?? dueDate;
  const day = date === today ? "Today" : formatDueDate(date, today);

  useEffect(() => {
    if (wasEditing.current && !editing) {
      editButton.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  function handleToggle(next: boolean) {
    startToggle(async () => {
      showColumn(getColumn({ ...task, completedAt: next ? new Date() : null }));
      await setTaskCompletedAction(id, next);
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
    startDelete(async () => {
      await deleteTaskAction(id);
      offerUndo({
        message: `Deleted "${title}"`,
        undo: () => restoreTaskAction(id),
      });
    });
  }

  function handleMove(date: string) {
    if (onMove) {
      onMove(task, date);
    } else {
      startMove(() => moveTasks([task], date));
    }
  }

  function handleDragStart(event: DragEvent<HTMLElement>) {
    // Not for a link in the notes.
    if (!onDrag || event.target !== event.currentTarget) {
      return;
    }
    event.dataTransfer.effectAllowed = "move";
    // Firefox only starts dragging with some data.
    event.dataTransfer.setData("application/x-stratum-task", id);
    // A whole row would cover the days.
    const name = board ? null : document.getElementById(titleId);
    if (name) {
      event.dataTransfer.setDragImage(name, 0, 0);
    }
    setDragging(true);
    onDrag(task);
  }

  if (editing) {
    return (
      <Element
        className={cn("px-2 py-2", board && "rounded-lg bg-card shadow-card")}
      >
        <TaskEditForm
          task={task}
          lists={lists}
          today={today}
          onClose={() => setEditing(false)}
        />
      </Element>
    );
  }

  return (
    <Element
      ref={row}
      data-task-row=""
      data-task-id={id}
      draggable={onDrag && !busy ? true : undefined}
      onDragStart={handleDragStart}
      onDragEnd={() => {
        setDragging(false);
        onDrag?.();
      }}
      className={cn(
        "group/task @container/task flex items-start gap-0.5 rounded-lg",
        board
          ? "bg-card py-2.5 pr-1.5 pl-3 shadow-card pointer-fine:cursor-grab"
          : "px-2 py-2 transition-colors focus-within:bg-muted hover:bg-muted",
        // The actions lie beside the column where there is room for them.
        !board && "xl:pointer-fine:-mr-14",
        found && "bg-accent",
        (busy || dragging) && "opacity-50",
        readOnly && "hover:bg-transparent",
      )}
    >
      <div className="mr-1 min-w-0 flex-1 space-y-0.5">
        <label className="flex items-start gap-3">
          <Checkbox
            className="mt-0.5"
            data-weekday={getWeekday(date)}
            aria-labelledby={titleId}
            data-doing={column === "doing" ? "" : undefined}
            checked={completed}
            onCheckedChange={handleToggle}
            disabled={busy || readOnly}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-x-4 @md/task:flex-row @md/task:items-baseline @md/task:justify-between">
            <span
              id={titleId}
              className={cn(
                "min-w-0 wrap-anywhere transition-colors",
                completed && "text-muted-foreground line-through",
              )}
            >
              {title}
            </span>
            <span className="flex flex-wrap gap-x-2.5 gap-y-1 text-sm text-muted-foreground @md/task:max-w-3/5 @md/task:shrink-0 @md/task:justify-end">
              {overdue ? (
                <span className="text-overdue">
                  {!hideDueDate && "Overdue since "}
                  {formatDueDate(dueDate, today)}
                </span>
              ) : (
                !hideDueDate && (
                  <DayTag date={date}>
                    {completedOn
                      ? `Completed ${date === today ? "today" : day}`
                      : day}
                  </DayTag>
                )
              )}
              {column === "doing" && !board && (
                <span className="font-medium text-foreground">Doing</span>
              )}
              {task.repeat && <span>{REPEAT_LABELS[task.repeat]}</span>}
              {list && !hideList && (
                <span className={cn(tagClass, "wrap-anywhere")}>
                  {list.name}
                </span>
              )}
              {page && (
                <Link
                  href={`/pages/${page.id}`}
                  draggable={false}
                  className={cn(
                    tagClass,
                    "flex min-w-0 items-center gap-1 transition-colors hover:bg-accent hover:text-accent-foreground [&_svg]:size-3.5",
                  )}
                >
                  <PageIcon icon={page.icon} className="-ml-0.5 text-sm" />
                  <span className="truncate">{getPageTitle(page)}</span>
                </Link>
              )}
            </span>
          </span>
        </label>
        {task.notes && <TaskNotes notes={task.notes} />}
      </div>
      {!board && (
        <Button
          ref={editButton}
          variant="ghost"
          size="icon-xs"
          className={cn(actionClass, readOnly && "invisible")}
          aria-label={`Edit "${title}"`}
          onClick={() => setEditing(true)}
          disabled={busy}
        >
          <PencilIcon />
        </Button>
      )}
      <TaskMenu
        task={task}
        today={today}
        className={cn(actionClass, readOnly && "invisible")}
        disabled={busy}
        triggerRef={board && editButton}
        column={column}
        onColumn={handleColumn}
        board={board}
        onEdit={board && (() => setEditing(true))}
        onMove={handleMove}
        onDelete={handleDelete}
      />
    </Element>
  );
}
