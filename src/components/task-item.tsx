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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDueDate } from "@/lib/due-date";
import { cn } from "@/lib/utils";

type TaskItemProps = {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  today: string;
};

export function TaskItem({
  id,
  title,
  dueDate,
  completed,
  today,
}: TaskItemProps) {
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
    });
  }

  if (editing) {
    return (
      <li className="py-3">
        <TaskEditForm
          id={id}
          title={title}
          dueDate={dueDate}
          onClose={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className={cn("flex items-start gap-1 py-3", deleting && "opacity-50")}>
      <label className="mr-2 flex min-w-0 flex-1 items-start gap-3 text-sm">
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
          {overdue && (
            <span className="block text-xs text-destructive">
              Overdue since {formatDueDate(dueDate, today)}
            </span>
          )}
        </span>
      </label>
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
