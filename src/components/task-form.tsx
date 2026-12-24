"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";

import { addTaskAction, type SaveResult } from "@/app/actions";
import { composerClass, TaskFields } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
import type { List } from "@/db/schema";
import { formatDueDate } from "@/lib/due-date";
import { parseQuickAdd } from "@/lib/quick-add";
import { REPEAT_LABELS, type Repeat } from "@/lib/repeat";
import { useShortcut } from "@/lib/use-shortcut";
import { cn } from "@/lib/utils";

type TaskFormProps = {
  today: string;
  lists: List[];
  /** The list whose page shows the form, if any. */
  currentListId?: string;
};

export function TaskForm({ today, lists, currentListId }: TaskFormProps) {
  const messageId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  // Unset until the user picks a date, so the default follows `today`.
  const [pickedDate, setPickedDate] = useState<string>();
  const [pickedListId, setPickedListId] = useState(currentListId ?? null);
  // The picked list may have been deleted in the meantime.
  const list = lists.find(({ id }) => id === pickedListId);
  const listId = list?.id ?? null;
  const [pickedRepeat, setPickedRepeat] = useState<Repeat | null>();
  // A picked date turns this off, so a title may also end with a date.
  const quickAdd = pickedDate ? null : parseQuickAdd(title, today);
  const dueDate = pickedDate ?? quickAdd?.dueDate ?? today;
  // Null is a choice too: the user picked "Does not repeat".
  const repeat =
    pickedRepeat !== undefined ? pickedRepeat : (quickAdd?.repeat ?? null);
  const [message, setMessage] = useState<string>();

  // Next.js keeps the state of hidden pages, so clear the message when leaving.
  useEffect(() => () => setMessage(undefined), []);

  useShortcut("n", () => titleRef.current?.focus());

  const hint =
    quickAdd &&
    [
      `Adds "${quickAdd.title}" for ${formatDueDate(dueDate, today)}`,
      repeat && REPEAT_LABELS[repeat].toLowerCase(),
    ]
      .filter(Boolean)
      .join(", ") + ".";

  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      setMessage(undefined);
      const result = await addTaskAction({
        title: quickAdd?.title ?? title,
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
      setPickedRepeat(undefined);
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
    <form
      ref={formRef}
      action={submit}
      className="group/composer"
      // Shows the details while they matter, also after a detour.
      data-filled={title || pickedDate || pickedRepeat ? "" : undefined}
    >
      <div
        className={cn(composerClass, "relative outline-none")}
        // Keeps the focus in Safari, which does not focus a clicked button.
        tabIndex={-1}
      >
        {/* Announces the circle of the task that will be added. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-3.5 size-5 rounded-full border-[1.5px] border-dashed border-primary/65 max-sm:hidden"
        />
        <TaskFields
          lists={lists}
          today={today}
          popupContainer={formRef}
          values={{ title, notes: "", dueDate, repeat, listId }}
          onChange={(values) => {
            setTitle(values.title);
            setPickedListId(values.listId);
            if (values.dueDate !== dueDate) {
              setPickedDate(values.dueDate);
            }
            if (values.repeat !== repeat) {
              setPickedRepeat(values.repeat);
            }
          }}
          titleLabel="New task"
          titleRef={titleRef}
          titleClassName="sm:pl-11.5"
          placeholder='Add a task, like "Call Anna tomorrow"'
          errorId={messageId}
          invalid={state.error !== undefined}
          // Only out of sight, so that a closing calendar can return the focus.
          detailsClassName="group-[:not(:focus-within,[data-filled])]/composer:sr-only"
        >
          <Button
            type="submit"
            size="sm"
            className="ml-auto"
            disabled={pending}
          >
            Add
          </Button>
        </TaskFields>
      </div>
      <p
        id={messageId}
        aria-live="polite"
        className="mt-2 px-1 text-sm text-muted-foreground empty:hidden data-error:text-destructive"
        data-error={state.error ? "" : undefined}
      >
        {state.error ?? hint ?? message}
      </p>
    </form>
  );
}
