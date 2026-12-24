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
  onClose: () => void;
};

export function TaskEditForm({ task, lists, onClose }: TaskEditFormProps) {
  const errorId = useId();
  const [values, setValues] = useState<TaskInput>({
    title: task.title,
    dueDate: task.dueDate,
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
        if (event.key === "Escape") {
          onClose();
        }
      }}
    >
      <div className="flex flex-wrap gap-2">
        <TaskFields
          lists={lists}
          values={values}
          onChange={setValues}
          titleLabel="Task"
          autoFocus
          errorId={errorId}
          invalid={state.error !== undefined}
        />
        <Button type="submit" disabled={pending}>
          Save
        </Button>
        <Button variant="ghost" onClick={onClose} disabled={pending}>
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
