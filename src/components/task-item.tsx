"use client";

import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { PencilIcon, Trash2Icon } from "lucide-react";

import { deleteTaskAction, setTaskCompletedAction } from "@/app/actions";
import { TaskEditForm } from "@/components/task-edit-form";
import { TaskNotes } from "@/components/task-notes";
import { useOfferUndo } from "@/components/undo-delete";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { List, Task } from "@/db/schema";
import { formatDueDate } from "@/lib/due-date";
import { REPEAT_LABELS } from "@/lib/repeat";
import { cn } from "@/lib/utils";

export type TaskItemProps = {
  /** With the completion day, completed tasks show it instead of the due date. */
  task: Task & { completedOn?: string | null };
  lists: List[];
  today: string;
  /** Hidden where the surrounding page already shows it. */
  hideDueDate?: boolean;
  hideList?: boolean;
};

export function TaskItem({
  task,
  lists,
  today,
  hideDueDate,
  hideList,
}: TaskItemProps) {
  const { id, title, dueDate } = task;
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
  const overdue = !optimisticCompleted && dueDate < today;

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
    startDelete(async () => {
      await deleteTaskAction(id);
      offerUndo({ id, title });
    });
  }

  if (editing) {
    return (
      <li className="py-3">
        <TaskEditForm
          task={task}
          lists={lists}
          onClose={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className={cn("flex items-start gap-1 py-3", deleting && "opacity-50")}>
      <div className="mr-2 min-w-0 flex-1 space-y-1">
        <label className="flex items-start gap-3 text-sm">
          <Checkbox
            className="mt-0.5"
            aria-labelledby={titleId}
            checked={optimisticCompleted}
            onCheckedChange={handleToggle}
            disabled={deleting}
          />
          <span className="min-w-0">
            <span
              id={titleId}
              className={cn(
                "wrap-anywhere",
                optimisticCompleted && "text-muted-foreground line-through",
              )}
            >
              {title}
            </span>
            <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
              {overdue ? (
                <span className="text-destructive">
                  Overdue since {formatDueDate(dueDate, today)}
                </span>
              ) : (
                !hideDueDate && (
                  <span>
                    {optimisticCompleted && task.completedOn
                      ? `Completed ${task.completedOn === today ? "today" : formatDueDate(task.completedOn, today)}`
                      : dueDate === today
                        ? "Today"
                        : formatDueDate(dueDate, today)}
                  </span>
                )
              )}
              {task.repeat && <span>{REPEAT_LABELS[task.repeat]}</span>}
              {list && !hideList && (
                <span className="wrap-anywhere">{list.name}</span>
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
        aria-label={`Edit "${title}"`}
        onClick={() => setEditing(true)}
        disabled={deleting}
      >
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Delete "${title}"`}
        onClick={handleDelete}
        disabled={deleting}
      >
        <Trash2Icon />
      </Button>
    </li>
  );
}
