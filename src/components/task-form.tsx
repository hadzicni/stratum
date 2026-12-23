"use client";

import { useActionState } from "react";

import { addTaskAction, type AddTaskState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_TITLE_LENGTH } from "@/lib/task-input";

const initialState: AddTaskState = {};

export function TaskForm() {
  const [state, formAction, pending] = useActionState(
    addTaskAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-2">
      <div className="flex gap-2">
        <Input
          name="title"
          aria-label="New task"
          aria-describedby="task-form-error"
          aria-invalid={state.error ? true : undefined}
          placeholder="Add a task"
          autoComplete="off"
          required
          maxLength={MAX_TITLE_LENGTH}
          defaultValue={state.title}
        />
        <Button type="submit" disabled={pending}>
          Add
        </Button>
      </div>
      <p
        id="task-form-error"
        aria-live="polite"
        className="text-sm text-destructive empty:hidden"
      >
        {state.error}
      </p>
    </form>
  );
}
