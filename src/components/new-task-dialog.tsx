"use client";

import { useActionState, useId, useRef, useState, type Ref } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import {
  addTaskAction,
  deleteTaskAction,
  type SaveResult,
} from "@/app/actions";
import { useNewTask } from "@/components/new-task";
import { TaskFields } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import { useOfferUndo } from "@/components/undo";
import type { List } from "@/db/schema";
import { formatDueDate, parseDueDate } from "@/lib/due-date";
import { parseQuickAdd } from "@/lib/quick-add";
import { REPEAT_LABELS, type Repeat } from "@/lib/repeat";
import type { Step } from "@/lib/task-input";

type NewTaskProps = { today: string; lists: List[] };

export function NewTaskDialog(props: NewTaskProps) {
  const { open, setOpen } = useNewTask();
  const titleRef = useRef<HTMLTextAreaElement>(null);
  // A task added from the page of a list belongs to it.
  const pathname = usePathname();
  const currentListId = /^\/lists\/([^/]+)/.exec(pathname)?.[1];
  // One added from the week is for the open day, unless that has passed.
  const openDay = parseDueDate(useSearchParams().get("day"));
  const defaultDate =
    pathname === "/week" && openDay && openDay > props.today
      ? openDay
      : props.today;

  return (
    <Dialog
      open={open}
      onOpenChange={(open, { reason }) => {
        // A click next to the dialog or a swipe should not discard what was typed.
        if (isCasualClose(reason) && titleRef.current?.value) {
          titleRef.current.focus();
        } else {
          setOpen(open);
        }
      }}
    >
      <DialogContent
        title="New task"
        titleHidden
        initialFocus={titleRef}
        className="sm:max-w-xl sm:rounded-sheet"
      >
        <NewTaskForm
          {...props}
          currentListId={currentListId}
          defaultDate={defaultDate}
          titleRef={titleRef}
          onClose={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function NewTaskForm({
  today,
  lists,
  currentListId,
  defaultDate,
  titleRef,
  onClose,
}: NewTaskProps & {
  currentListId?: string;
  defaultDate: string;
  titleRef: Ref<HTMLTextAreaElement>;
  onClose: () => void;
}) {
  const messageId = useId();
  const offerUndo = useOfferUndo();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  // Unset until the user picks a date, so the default follows the day. Null is a
  // choice too: the user picked "No date".
  const [pickedDate, setPickedDate] = useState<string | null>();
  const [pickedListId, setPickedListId] = useState(currentListId ?? null);
  // The picked list may have been deleted in the meantime.
  const listId = lists.find(({ id }) => id === pickedListId)?.id ?? null;
  const [pickedRepeat, setPickedRepeat] = useState<Repeat | null>();
  // A picked date turns this off, so a title may also end with a date.
  const quickAdd =
    pickedDate === undefined ? parseQuickAdd(title, today) : null;
  const dueDate =
    pickedDate === undefined ? (quickAdd?.dueDate ?? defaultDate) : pickedDate;
  // Null is a choice too: the user picked "Does not repeat".
  const repeat =
    pickedRepeat !== undefined ? pickedRepeat : (quickAdd?.repeat ?? null);

  const hint =
    quickAdd &&
    [
      `Adds "${quickAdd.title}" for ${formatDueDate(quickAdd.dueDate, today)}`,
      repeat && REPEAT_LABELS[repeat].toLowerCase(),
    ]
      .filter(Boolean)
      .join(", ") + ".";

  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      const newTitle = quickAdd?.title ?? title.trim();
      const { id, error } = await addTaskAction({
        title: newTitle,
        notes,
        dueDate,
        repeat,
        listId,
        steps,
      });
      if (id) {
        onClose();
        const day =
          dueDate === today
            ? "today"
            : dueDate && formatDueDate(dueDate, today);
        offerUndo({
          message: `Added "${newTitle}" ${day ? `for ${day}` : "without a date"}`,
          undo: () => deleteTaskAction(id),
        });
      }
      return { error };
    },
    {},
  );

  return (
    <form action={submit}>
      <TaskFields
        lists={lists}
        today={today}
        values={{ title, notes, dueDate, repeat, listId, steps }}
        onChange={(values) => {
          setTitle(values.title);
          setNotes(values.notes);
          setSteps(values.steps ?? []);
          setPickedListId(values.listId);
          if (values.dueDate !== dueDate) {
            setPickedDate(values.dueDate);
          }
          if (values.repeat !== repeat) {
            setPickedRepeat(values.repeat);
          }
        }}
        titleRef={titleRef}
        errorId={messageId}
        invalid={state.error !== undefined}
      />
      <div className="flex items-center gap-4 border-t py-3 pr-3 pl-5 max-sm:flex-col max-sm:items-stretch max-sm:pl-3">
        <p
          id={messageId}
          aria-live="polite"
          className="min-w-0 flex-1 text-sm wrap-anywhere text-muted-foreground data-error:text-destructive max-sm:px-2"
          data-error={state.error ? "" : undefined}
        >
          {state.error ?? hint ?? 'Try "Call Anna tomorrow".'}
        </p>
        <DialogActions>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" disabled={pending}>
            Add task
          </Button>
        </DialogActions>
      </div>
    </form>
  );
}
