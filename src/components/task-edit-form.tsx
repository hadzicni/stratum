"use client";

import { useActionState, useId, useState } from "react";

import { updateTaskAction, type SaveTaskResult } from "@/app/actions";
import { TaskFields, type TaskValues } from "@/components/task-fields";
import { Button } from "@/components/ui/button";

type TaskEditFormProps = TaskValues & { id: string; onClose: () => void };

export function TaskEditForm({
  id,
  title,
  dueDate,
  onClose,
}: TaskEditFormProps) {
  const errorId = useId();
  const [values, setValues] = useState<TaskValues>({ title, dueDate });
  const [state, submit, pending] = useActionState(
    async (): Promise<SaveTaskResult> => {
      const result = await updateTaskAction(id, values);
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
