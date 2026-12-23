"use client";

import { useId, useOptimistic, useTransition } from "react";
import { Trash2Icon } from "lucide-react";

import { deleteTaskAction, setTaskCompletedAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

type TaskItemProps = {
  id: string;
  title: string;
  completed: boolean;
};

export function TaskItem({ id, title, completed }: TaskItemProps) {
  const titleId = useId();
  const [optimisticCompleted, setOptimisticCompleted] =
    useOptimistic(completed);
  const [, startToggle] = useTransition();
  const [deleting, startDelete] = useTransition();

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

  return (
    <li className={cn("flex items-start gap-3 py-3", deleting && "opacity-50")}>
      <label className="flex min-w-0 flex-1 items-start gap-3 text-sm">
        <Checkbox
          className="mt-0.5"
          aria-labelledby={titleId}
          checked={optimisticCompleted}
          onCheckedChange={handleToggle}
          disabled={deleting}
        />
        <span
          id={titleId}
          className={cn(
            "min-w-0 wrap-anywhere",
            optimisticCompleted && "text-muted-foreground line-through",
          )}
        >
          {title}
        </span>
      </label>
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
