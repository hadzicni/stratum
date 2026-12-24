"use client";

import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { PencilIcon, Trash2Icon } from "lucide-react";

import {
  deleteTaskAction,
  restoreTaskAction,
  setTaskCompletedAction,
} from "@/app/actions";
import { DayTag } from "@/components/day-tag";
import { PageIcon } from "@/components/page-icon";
import { TaskEditForm } from "@/components/task-edit-form";
import { TaskNotes } from "@/components/task-notes";
import { useOfferUndo } from "@/components/undo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import { formatDueDate } from "@/lib/due-date";
import { useIsFoundTask } from "@/lib/found-task";
import { getPageTitle } from "@/lib/page-tree";
import { REPEAT_LABELS } from "@/lib/repeat";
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
};

// What a task belongs to, set apart from its title.
const tagClass = "rounded-md bg-secondary/70 px-1.5";

// Shown while pointing at the task or moving through it with the keyboard.
const actionClass =
  "opacity-0 group-focus-within/task:opacity-100 group-hover/task:opacity-100 pointer-coarse:size-8 pointer-coarse:opacity-100";

export function TaskItem({
  task,
  lists,
  today,
  hideDueDate,
  hideList,
  as: Element = "li",
  readOnly,
  onDelete,
}: TaskItemProps) {
  const { id, title, dueDate, page } = task;
  const completed = task.completedAt !== null;
  const list = lists.find((list) => list.id === task.listId);
  const offerUndo = useOfferUndo();
  const titleId = useId();
  const [optimisticCompleted, setOptimisticCompleted] =
    useOptimistic(completed);
  const [, startToggle] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const row = useRef<HTMLDivElement & HTMLLIElement>(null);
  const found = useIsFoundTask(id, row);
  const overdue = !optimisticCompleted && dueDate < today;
  const completedOn = optimisticCompleted ? task.completedOn : null;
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
      setOptimisticCompleted(next);
      await setTaskCompletedAction(id, next);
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

  if (editing) {
    return (
      <Element className="px-2 py-2">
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
      className={cn(
        "group/task @container/task flex items-start gap-0.5 rounded-lg px-2 py-2 transition-colors focus-within:bg-muted hover:bg-muted",
        // The actions lie beside the column where there is room for them.
        "xl:pointer-fine:-mr-14",
        found && "bg-accent",
        deleting && "opacity-50",
        readOnly && "hover:bg-transparent",
      )}
    >
      <div className="mr-1 min-w-0 flex-1 space-y-0.5">
        <label className="flex items-start gap-3">
          <Checkbox
            className="mt-0.5"
            data-weekday={getWeekday(date)}
            aria-labelledby={titleId}
            checked={optimisticCompleted}
            onCheckedChange={handleToggle}
            disabled={deleting || readOnly}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-x-4 @md/task:flex-row @md/task:items-baseline @md/task:justify-between">
            <span
              id={titleId}
              className={cn(
                "min-w-0 wrap-anywhere transition-colors",
                optimisticCompleted && "text-muted-foreground line-through",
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
              {task.repeat && <span>{REPEAT_LABELS[task.repeat]}</span>}
              {list && !hideList && (
                <span className={cn(tagClass, "wrap-anywhere")}>
                  {list.name}
                </span>
              )}
              {page && (
                <Link
                  href={`/pages/${page.id}`}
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
      <Button
        ref={editButton}
        variant="ghost"
        size="icon-xs"
        className={cn(actionClass, readOnly && "invisible")}
        aria-label={`Edit "${title}"`}
        onClick={() => setEditing(true)}
        disabled={deleting}
      >
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        className={cn(actionClass, readOnly && "invisible")}
        aria-label={`Delete "${title}"`}
        onClick={handleDelete}
        disabled={deleting}
      >
        <Trash2Icon />
      </Button>
    </Element>
  );
}
