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
import { formatDueDate, getAddedMessage, parseDueDate } from "@/lib/due-date";
import { describeFailure } from "@/lib/failure";
import { completeList, parseQuickAdd, suggestLists } from "@/lib/quick-add";
import { describeRepeat, type Repeat } from "@/lib/repeat";
import type { Step } from "@/lib/task-input";

const MAX_SUGGESTIONS = 4;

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
  const [pickedListId, setPickedListId] = useState<string | null>();
  const [pickedRepeat, setPickedRepeat] = useState<Repeat | null>();
  // What was picked is no longer looked for, so a title may also end with a date.
  const quickAdd = parseQuickAdd(
    title,
    pickedDate === undefined ? today : null,
    pickedListId === undefined ? lists : [],
  );
  const dueDate =
    pickedDate !== undefined
      ? pickedDate
      : quickAdd?.dueDate !== undefined
        ? quickAdd.dueDate
        : defaultDate;
  const wantedListId =
    pickedListId !== undefined
      ? pickedListId
      : (quickAdd?.listId ?? currentListId);
  // It may have been deleted in the meantime.
  const list = lists.find(({ id }) => id === wantedListId);
  const listId = list?.id ?? null;
  const suggestedLists =
    pickedListId === undefined
      ? suggestLists(title, lists).slice(0, MAX_SUGGESTIONS)
      : [];
  // Null is a choice too: the user picked "Does not repeat".
  const repeat =
    pickedRepeat !== undefined ? pickedRepeat : (quickAdd?.repeat ?? null);

  const hint =
    quickAdd &&
    [
      `Adds "${quickAdd.title}" ${dueDate ? `for ${formatDueDate(dueDate, today)}` : "without a date"}`,
      repeat && describeRepeat(repeat),
      list && `to ${list.name}`,
    ]
      .filter(Boolean)
      .join(", ") + ".";

  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      const newTitle = quickAdd?.title ?? title.trim();
      offerUndo(null);
      const { id, error } = await addTaskAction({
        title: newTitle,
        notes,
        dueDate,
        repeat,
        listId,
        steps,
      }).catch((error) => ({ id: undefined, error: describeFailure(error) }));
      if (id) {
        onClose();
        offerUndo({
          message: getAddedMessage(newTitle, dueDate, today),
          undo: () => deleteTaskAction(id),
        });
      }
      return { error };
    },
    {},
  );

  return (
    <form
      action={submit}
      // Another Enter would add it again.
      onSubmit={(event) => pending && event.preventDefault()}
      onKeyDown={(event) => {
        if (
          event.key === "Tab" &&
          !event.shiftKey &&
          suggestedLists.length > 0 &&
          event.target instanceof HTMLTextAreaElement &&
          event.target.required
        ) {
          event.preventDefault();
          setTitle(completeList(title, suggestedLists[0]));
        }
      }}
    >
      <TaskFields
        lists={lists}
        today={today}
        values={{ title, notes, dueDate, repeat, listId, steps }}
        onChange={(values) => {
          setTitle(values.title);
          setNotes(values.notes);
          setSteps(values.steps ?? []);
          if (values.listId !== listId) {
            setPickedListId(values.listId);
          }
          if (values.dueDate !== dueDate) {
            setPickedDate(values.dueDate);
            if (quickAdd?.repeat) {
              // "every week" also said the date, but the repetition is still meant. It
              // goes from the title to where it can be seen.
              setTitle(quickAdd.title);
              setPickedRepeat(values.repeat);
              if (quickAdd.listId) {
                setPickedListId(values.listId);
              }
            }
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
        <div
          id={messageId}
          aria-live="polite"
          className="min-w-0 flex-1 text-sm wrap-anywhere text-muted-foreground data-error:text-destructive max-sm:px-2"
          data-error={state.error ? "" : undefined}
        >
          {state.error ??
            (suggestedLists.length > 0 ? (
              <span className="-my-1 flex [scrollbar-width:none] items-center gap-1 overflow-x-auto pointer-coarse:-my-2">
                <span className="sr-only">Lists: </span>
                {suggestedLists.map((list, index) => (
                  <button
                    key={list.id}
                    type="button"
                    tabIndex={-1}
                    className="flex h-7 max-w-40 shrink-0 items-center gap-1.5 rounded-md bg-foreground/6 px-2 transition-colors first-of-type:text-foreground hover:bg-foreground/10 hover:text-foreground pointer-coarse:h-9"
                    // Keeps the focus in the title.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setTitle(completeList(title, list))}
                  >
                    <span className="truncate">#{list.name}</span>
                    {index === 0 && (
                      <kbd className="font-sans text-xs text-muted-foreground pointer-coarse:hidden">
                        Tab
                      </kbd>
                    )}
                  </button>
                ))}
              </span>
            ) : (
              (hint ??
              `Try "Call Anna tomorrow${lists.length > 0 ? ` #${lists[0].name}` : ""}".`)
            ))}
        </div>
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
