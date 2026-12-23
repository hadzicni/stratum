"use client";

import { useActionState, useEffect, useId, useState } from "react";

import { addTaskAction, type SaveResult } from "@/app/actions";
import { TaskFields } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
import type { List } from "@/db/schema";
import { formatDueDate } from "@/lib/due-date";
import type { Repeat } from "@/lib/repeat";

type TaskFormProps = {
  today: string;
  lists: List[];
  /** The list whose page shows the form, if any. */
  currentListId?: string;
};

export function TaskForm({ today, lists, currentListId }: TaskFormProps) {
  const messageId = useId();
  const [title, setTitle] = useState("");
  // Unset until the user picks a date, so the default follows `today`.
  const [pickedDate, setPickedDate] = useState<string>();
  const dueDate = pickedDate ?? today;
  const [pickedListId, setPickedListId] = useState(currentListId ?? null);
  // The picked list may have been deleted in the meantime.
  const list = lists.find(({ id }) => id === pickedListId);
  const listId = list?.id ?? null;
  const [repeat, setRepeat] = useState<Repeat | null>(null);
  const [message, setMessage] = useState<string>();

  // Next.js keeps the state of hidden pages, so clear the message when leaving.
  useEffect(() => () => setMessage(undefined), []);

  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      setMessage(undefined);
      const result = await addTaskAction({
        title,
        notes: "",
        dueDate,
        repeat,
        listId,
      });
      if (result.error) {
        return result;
      }
      setTitle("");
      setPickedDate(undefined);
      setRepeat(null);
      // Confirm tasks that do not show up below the form.
      if (currentListId && listId !== currentListId) {
        setMessage(list ? `Added to ${list.name}.` : "Added without a list.");
      } else if (!currentListId && dueDate > today) {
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
          lists={lists}
          values={{ title, notes: "", dueDate, repeat, listId }}
          onChange={(values) => {
            setTitle(values.title);
            if (values.dueDate !== dueDate) {
              setPickedDate(values.dueDate);
            }
            setPickedListId(values.listId);
            setRepeat(values.repeat);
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
