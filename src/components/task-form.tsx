"use client";

import { useActionState, useEffect, useId, useState } from "react";

import { addTaskAction, type SaveTaskResult } from "@/app/actions";
import { TaskFields } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
import { formatDueDate } from "@/lib/due-date";

export function TaskForm({ today }: { today: string }) {
  const messageId = useId();
  const [title, setTitle] = useState("");
  // Unset until the user picks a date, so the default follows `today`.
  const [pickedDate, setPickedDate] = useState<string>();
  const dueDate = pickedDate ?? today;
  const [message, setMessage] = useState<string>();

  // Next.js keeps the state of hidden pages, so clear the message when leaving.
  useEffect(() => () => setMessage(undefined), []);

  const [state, submit, pending] = useActionState(
    async (): Promise<SaveTaskResult> => {
      setMessage(undefined);
      const result = await addTaskAction({ title, dueDate });
      if (result.error) {
        return result;
      }
      setTitle("");
      setPickedDate(undefined);
      if (dueDate > today) {
        // The task does not show up in the list below.
        setMessage(`Added for ${formatDueDate(dueDate, today)}.`);
      }
      return result;
    },
    {},
  );

  return (
    <form action={submit} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <TaskFields
          values={{ title, dueDate }}
          onChange={(values) => {
            setTitle(values.title);
            if (values.dueDate !== dueDate) {
              setPickedDate(values.dueDate);
            }
          }}
          titleLabel="New task"
          placeholder="Add a task"
          errorId={messageId}
          invalid={state.error !== undefined}
        />
        <Button type="submit" disabled={pending}>
          Add
        </Button>
      </div>
      <p
        id={messageId}
        aria-live="polite"
        className="text-sm text-muted-foreground empty:hidden data-error:text-destructive"
        data-error={state.error ? "" : undefined}
      >
        {state.error ?? message}
      </p>
    </form>
  );
}
