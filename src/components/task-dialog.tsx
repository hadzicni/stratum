"use client";

import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Trash2Icon } from "lucide-react";

import {
  setStepDoneAction,
  updateTaskAction,
  type SaveResult,
} from "@/app/actions";
import { LastEdit } from "@/components/last-edit";
import { PageIcon } from "@/components/page-icon";
import { TaskFields } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import { ViewLink } from "@/components/view-link";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import { getColumn, type Column, type ColumnId } from "@/lib/board";
import { formatDueDate } from "@/lib/due-date";
import { describeFailure } from "@/lib/failure";
import { growFrom, shrinkInto } from "@/lib/grow";
import { getPageTitle } from "@/lib/page-tree";
import type { Step, TaskInput } from "@/lib/task-input";
import { isTouch } from "@/lib/utils";
import { useServerChange } from "@/lib/use-server-change";

type TaskDialogProps = {
  task: Task & { completedOn?: string | null; page?: ListedTask["page"] };
  lists: List[];
  columns: Column[];
  today: string;
  onColumn: (column: ColumnId) => void;
  onDelete: () => void;
};

/** Everything about a task, to read and to change. */
export function TaskDialog({
  open,
  onOpenChange,
  finalFocus,
  card,
  ...props
}: TaskDialogProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalFocus: RefObject<HTMLElement | null>;
  /** The dialog grows out of it, and returns to the one with the same name. */
  card: RefObject<HTMLElement | null>;
}) {
  const popupRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const changed = useRef(false);

  function close() {
    changed.current = false;
    const name = card.current?.dataset.glide;
    if (popupRef.current && name) {
      // The task may be in another column by then.
      shrinkInto(
        () =>
          [
            ...document.querySelectorAll<HTMLElement>(`[data-glide="${name}"]`),
          ].find((card) => card.checkVisibility()),
        popupRef.current,
      );
    }
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(open, { reason }) => {
        // A click next to the dialog or a swipe should not discard changes.
        if (isCasualClose(reason) && changed.current) {
          titleRef.current?.focus();
        } else if (!open) {
          close();
        }
      }}
    >
      <DialogContent
        ref={popupRef}
        title="Task"
        titleHidden
        initialFocus={() => {
          // Reading a task should not open the keyboard of a phone.
          if (isTouch()) {
            return popupRef.current;
          }
          const end = titleRef.current?.value.length ?? 0;
          titleRef.current?.setSelectionRange(end, end);
          return titleRef.current;
        }}
        finalFocus={finalFocus}
        className="sm:max-w-xl sm:rounded-sheet"
      >
        <TaskForm
          {...props}
          card={card}
          titleRef={titleRef}
          onChanged={(value) => {
            changed.current = value;
          }}
          onClose={close}
        />
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({
  task,
  lists,
  columns,
  today,
  titleRef,
  onChanged,
  onColumn,
  onDelete,
  onClose,
  card,
}: TaskDialogProps & {
  card: RefObject<HTMLElement | null>;
  titleRef: RefObject<HTMLTextAreaElement | null>;
  /** Says whether something differs from what is saved. */
  onChanged: (changed: boolean) => void;
  onClose: () => void;
}) {
  const messageId = useId();
  const form = useRef<HTMLFormElement>(null);

  // Before it is seen for the first time.
  useLayoutEffect(() => {
    const dialog = form.current!.closest<HTMLElement>("[role=dialog]");
    if (dialog && card.current) {
      return growFrom(card.current, dialog);
    }
  }, [card]);
  const [saved, setSaved] = useState<TaskInput & { column: ColumnId }>({
    title: task.title,
    notes: task.notes,
    dueDate: task.dueDate,
    dueTime: task.dueTime,
    repeat: task.repeat,
    listId: task.listId,
    steps: task.steps,
    column: getColumn(task),
  });
  const [{ column, ...values }, setValues] = useState(saved);
  const [, startCheck] = useServerChange();
  const { page, completedOn } = task;

  function change(next: Partial<typeof saved>) {
    const all = { ...values, column, ...next };
    setValues(all);
    onChanged(JSON.stringify(all) !== JSON.stringify(saved));
  }

  /** Doing a step is not editing the task, so it needs no "Save". */
  function checkStep({ id }: Step, done: boolean) {
    const check = (steps: Step[] = [], checked = done) =>
      steps.map((step) => (step.id === id ? { ...step, done: checked } : step));
    const now = { ...saved, steps: check(saved.steps) };
    const all = { ...values, column, steps: check(values.steps) };
    setSaved(now);
    setValues(all);
    onChanged(JSON.stringify(all) !== JSON.stringify(now));
    if (saved.steps?.some((step) => step.id === id)) {
      startCheck(
        () => setStepDoneAction(task.id, id, done),
        () => {
          const undo = (all: typeof saved) => ({
            ...all,
            steps: check(all.steps, !done),
          });
          setSaved(undo);
          setValues(undo);
        },
      );
    }
  }

  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      // Only looking at a task is not an edit.
      const same =
        JSON.stringify({ ...values, column }) ===
        JSON.stringify({ ...saved, column });
      const result = same
        ? {}
        : await updateTaskAction(task.id, values).catch(
            (error): SaveResult => ({ error: describeFailure(error) }),
          );
      if (!result.error) {
        onClose();
        if (column !== saved.column) {
          onColumn(column);
        }
      }
      return result;
    },
    {},
  );

  return (
    <form
      ref={form}
      action={submit}
      onSubmit={(event) => pending && event.preventDefault()}
    >
      <TaskFields
        lists={lists}
        today={today}
        values={values}
        onChange={change}
        columns={columns}
        column={column}
        onColumnChange={(column) => change({ column })}
        onStepCheck={checkStep}
        titleRef={titleRef}
        errorId={messageId}
        invalid={state.error !== undefined}
      />
      <p className="-mt-1 flex flex-wrap gap-x-3 gap-y-1 pr-5 pb-5 pl-5 text-sm text-muted-foreground sm:pl-13">
        {page && (
          <ViewLink
            href={`/pages/${page.id}`}
            className="flex min-w-0 items-center gap-1.5 rounded-sm hover:text-foreground [&_svg]:size-3.5"
          >
            <PageIcon icon={page.icon} />
            <span className="truncate underline decoration-foreground/30 underline-offset-3">
              {getPageTitle(page)}
            </span>
          </ViewLink>
        )}
        {completedOn && (
          <span>
            Completed{" "}
            {completedOn === today
              ? "today"
              : formatDueDate(completedOn, today)}
          </span>
        )}
        <span>
          <LastEdit at={task.editedAt} today={today} />
        </span>
      </p>
      <p
        id={messageId}
        aria-live="polite"
        className="px-5 pb-4 text-sm text-destructive empty:hidden sm:pl-13"
      >
        {state.error}
      </p>
      <div className="flex items-center gap-2 border-t p-3">
        <Button
          variant="ghost"
          className="mr-auto text-muted-foreground"
          disabled={pending}
          onClick={() => {
            onClose();
            onDelete();
          }}
        >
          <Trash2Icon />
          Delete
        </Button>
        <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}
