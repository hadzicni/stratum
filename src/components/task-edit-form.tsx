"use client";

import { useActionState, useId, useState } from "react";

import { updateTaskAction, type SaveResult } from "@/app/actions";
import { TaskFields } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
import type { List, Task } from "@/db/schema";
import type { TaskInput } from "@/lib/task-input";

type TaskEditFormProps = {
  task: Task;
  lists: List[];
  today: string;
  onClose: () => void;
};

export function TaskEditForm({
  task,
  lists,
  today,
  onClose,
}: TaskEditFormProps) {
  const errorId = useId();
  const [values, setValues] = useState<TaskInput>({
    title: task.title,
    notes: task.notes,
    dueDate: task.dueDate,
    repeat: task.repeat,
    listId: task.listId,
  });
  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      const result = await updateTaskAction(task.id, values);
      if (!result.error) {
        onClose();
      }
      return result;
    },
    {},
  );

  return (
    <form
      action={submit}
      className="space-y-2"
      onKeyDown={(event) => {
        // An open calendar or select is outside, and closes by itself.
        if (
          event.key === "Escape" &&
          event.currentTarget.contains(event.target as Node)
        ) {
          onClose();
        }
      }}
    >
      <div className="overflow-hidden rounded-xl border border-input bg-card shadow-resting transition-[border-color,box-shadow] focus-within:border-ring focus-within:shadow-[0_0_0_1px_var(--ring)]">
        <TaskFields
          lists={lists}
          today={today}
          values={values}
          onChange={setValues}
          titleLabel="Task"
          autoFocus
          errorId={errorId}
          invalid={state.error !== undefined}
        />
      </div>
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" disabled={pending}>
          Save
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
      </div>
      <p
        id={errorId}
        aria-live="polite"
        className="text-sm text-destructive empty:hidden"
      >
        {state.error}
      </p>
    </form>
  );
}
