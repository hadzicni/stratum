"use client";

import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { Trash2Icon } from "lucide-react";

import { setStepDoneAction, updateTaskAction } from "@/actions/tasks";
import { PageIcon } from "@/components/pages/page-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { HistoryLines } from "@/components/shared/history-lines";
import { ViewLink } from "@/components/shared/view-link";
import {
  DependencyLists,
  WaitsForPicker,
} from "@/components/tasks/dependencies";
import { TaskFields } from "@/components/tasks/task-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import type { RelatedTask } from "@/db/tasks/dependencies";
import type { ListedTask } from "@/db/tasks/task-queries";
import type { TaskUpdate } from "@/db/tasks/tasks";
import { useServerChange } from "@/hooks/use-server-change";
import { describeFailure } from "@/lib/failure";
import { growFrom, shrinkInto } from "@/lib/motion/grow";
import { getPageTitle } from "@/lib/pages/page-tree";
import type { SaveResult } from "@/lib/save-result";
import { getColumn, type Column, type ColumnId } from "@/lib/tasks/board";
import type { Step, TaskInput } from "@/lib/tasks/task-input";
import { getChanges, getTaskFields } from "@/lib/tasks/task-merge";
import { isTouch } from "@/lib/utils";

type TaskDialogProps = {
  task: Task & Partial<Pick<ListedTask, "page" | "waitsFor" | "neededFor">>;
  lists: List[];
  projects: ProjectSummary[];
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
        className="sm:max-w-180 sm:rounded-sheet"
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

/** Leads to the project or page that the task belongs to. */
const PlaceLink = ({
  href,
  icon,
  children,
}: {
  href: ComponentProps<typeof ViewLink>["href"];
  icon: ReactNode;
  children: string;
}) => (
  <ViewLink
    href={href}
    className="flex min-w-0 items-center gap-1.5 rounded-sm hover:text-foreground [&_svg]:size-3.5 [&_svg]:shrink-0"
  >
    {icon}
    <span className="truncate underline decoration-foreground/30 underline-offset-3">
      {children}
    </span>
  </ViewLink>
);

function TaskForm({
  task,
  lists,
  projects,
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
  const [saved, setSaved] = useState<
    Omit<TaskInput, "waitsFor"> & {
      column: ColumnId;
      waitsFor: RelatedTask[];
    }
  >({
    ...getTaskFields(task),
    waitsFor: task.waitsFor ?? [],
    column: getColumn(task),
  });
  const [{ column, waitsFor, ...values }, setValues] = useState(saved);
  const waitsForButton = useRef<HTMLButtonElement>(null);
  const [, startCheck] = useServerChange();
  const [uploading, setUploading] = useState(false);
  const project = projects.find(({ id }) => id === values.projectId);
  // The notes of its project are in the view of that.
  const page = task.page?.id === project?.pageId ? undefined : task.page;

  function change(next: Partial<typeof saved>) {
    const all = { ...values, waitsFor, column, ...next };
    setValues(all);
    onChanged(JSON.stringify(all) !== JSON.stringify(saved));
  }

  /** Doing a step is not editing the task, so it needs no "Save". */
  function checkStep({ id }: Step, done: boolean) {
    const check = (steps: Step[] = [], checked = done) =>
      steps.map((step) => (step.id === id ? { ...step, done: checked } : step));
    const now = { ...saved, steps: check(saved.steps) };
    const all = { ...values, waitsFor, column, steps: check(values.steps) };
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
      // Anything else would undo what changed somewhere else.
      const changes = {
        ...getChanges(saved, values),
        ...(waitsFor !== saved.waitsFor && {
          waitsFor: waitsFor.map(({ id }) => id),
        }),
      };
      const { current, ...result }: TaskUpdate =
        // Only looking at a task is not an edit.
        Object.keys(changes).length === 0
          ? {}
          : await updateTaskAction(
              task.id,
              changes,
              getChanges(values, saved),
            ).catch((error) => ({ error: describeFailure(error) }));
      if (current) {
        // What the user did not touch is shown as it is now.
        const now = { ...saved, ...current };
        setSaved(now);
        setValues({ ...now, waitsFor, column, ...getChanges(saved, values) });
      }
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
      onSubmit={(event) => (pending || uploading) && event.preventDefault()}
    >
      <TaskFields
        lists={lists}
        projects={projects}
        projectFixed={projects.some(({ pageId }) => pageId === task.pageId)}
        today={today}
        values={values}
        onChange={change}
        onUploading={setUploading}
        columns={columns}
        column={column}
        onColumnChange={(column) => change({ column })}
        onStepCheck={checkStep}
        titleRef={titleRef}
        errorId={messageId}
        invalid={state.error !== undefined}
        moreDetails={
          <WaitsForPicker
            taskId={task.id}
            waitsFor={waitsFor}
            onChange={(waitsFor) => change({ waitsFor })}
            buttonRef={waitsForButton}
          />
        }
        hasMoreSet={waitsFor.length > 0}
        about={
          <p className="mt-2 grid gap-1 border-t px-2.5 pt-3 pb-1 text-sm text-muted-foreground">
            {project && (
              <PlaceLink
                href={`/projects/${project.id}`}
                icon={<ProjectIcon icon={project.icon} />}
              >
                {project.name}
              </PlaceLink>
            )}
            {page && (
              <PlaceLink
                href={`/pages/${page.id}`}
                icon={<PageIcon icon={page.icon} />}
              >
                {getPageTitle(page)}
              </PlaceLink>
            )}
            <HistoryLines
              createdAt={task.createdAt}
              editedAt={task.editedAt}
              completedAt={task.completedAt}
              today={today}
            />
          </p>
        }
      >
        <DependencyLists
          waitsFor={waitsFor}
          neededFor={task.neededFor ?? []}
          onRemove={(id) => {
            change({ waitsFor: waitsFor.filter((task) => task.id !== id) });
            waitsForButton.current?.focus();
          }}
        />
      </TaskFields>
      <p
        id={messageId}
        aria-live="polite"
        className="border-t px-6 py-3 text-sm text-destructive empty:hidden"
      >
        {state.error}
      </p>
      <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t bg-popover p-3">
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
        <Button type="submit" disabled={pending || uploading}>
          Save
        </Button>
      </div>
    </form>
  );
}
