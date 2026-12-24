"use client";

import { useActionState, useId, useState } from "react";

import { updateTaskAction, type SaveResult } from "@/app/actions";
import { composerClass, TaskFields } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { List, Task } from "@/db/schema";
import { MAX_NOTES_LENGTH, type TaskInput } from "@/lib/task-input";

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
      <div className={composerClass}>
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
        <Textarea
          className="rounded-none border-0 border-t border-border bg-transparent px-3.5 hover:border-border focus-visible:border-border focus-visible:outline-none"
          aria-label="Notes"
          placeholder="Notes"
          maxLength={MAX_NOTES_LENGTH}
          value={values.notes}
          onChange={(event) =>
            setValues({ ...values, notes: event.currentTarget.value })
          }
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.currentTarget.form?.requestSubmit();
            }
          }}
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
