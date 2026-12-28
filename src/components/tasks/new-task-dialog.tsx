"use client";

import { useActionState, useId, useRef, useState, type Ref } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { addTaskAction, deleteTaskAction } from "@/actions/tasks";
import { useOfferUndo } from "@/components/shared/undo";
import { useNewTask } from "@/components/tasks/new-task";
import { TaskFields } from "@/components/tasks/task-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import { getAddedMessage, parseDueDate } from "@/lib/dates/due-date";
import type { Repeat } from "@/lib/dates/repeat";
import { describeFailure } from "@/lib/failure";
import type { StoredFile } from "@/lib/files/files";
import type { SaveResult } from "@/lib/save-result";
import { parseFilter } from "@/lib/tasks/board-filter";
import {
  getPriorityLabel,
  NO_PRIORITY,
  type Priority,
} from "@/lib/tasks/priority";
import type { Notes } from "@/lib/tasks/notes";
import type { Step } from "@/lib/tasks/task-input";
import { parseTaskTags, suggestTags } from "@/lib/tasks/task-tags";

const MAX_SUGGESTIONS = 4;

type NewTaskProps = {
  today: string;
  lists: List[];
  projects: ProjectSummary[];
};

/** No date, unless the view would not show the new task then. */
function getDefaultDate(
  pathname: string,
  params: Pick<URLSearchParams, "get">,
  today: string,
): string | null {
  if (pathname === "/week") {
    // The open day, unless that has passed.
    const openDay = parseDueDate(params.get("day"));
    return openDay && openDay > today ? openDay : today;
  }
  return parseFilter(params).due.includes("today") ? today : null;
}

export function NewTaskDialog(props: NewTaskProps) {
  const { open, date, setOpen } = useNewTask();
  const titleRef = useRef<HTMLTextAreaElement>(null);
  // A task added from the view of a list or project belongs to it.
  const pathname = usePathname();
  const currentListId = /^\/lists\/([^/]+)/.exec(pathname)?.[1];
  const currentProjectId = /^\/projects\/([^/]+)/.exec(pathname)?.[1];
  const params = useSearchParams();
  const defaultDate = date ?? getDefaultDate(pathname, params, props.today);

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
        className="sm:max-w-180 sm:rounded-sheet"
      >
        <NewTaskForm
          {...props}
          currentListId={currentListId}
          currentProjectId={currentProjectId}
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
  projects,
  currentListId,
  currentProjectId,
  defaultDate,
  titleRef,
  onClose,
}: NewTaskProps & {
  currentListId?: string;
  currentProjectId?: string;
  defaultDate: string | null;
  titleRef: Ref<HTMLTextAreaElement>;
  onClose: () => void;
}) {
  const messageId = useId();
  const offerUndo = useOfferUndo();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState<Notes | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [uploading, setUploading] = useState(false);
  // Unset until the user picks a date, so the default follows the day. Null is a
  // choice too: the user picked "No date".
  const [pickedDate, setPickedDate] = useState<string | null>();
  const [pickedListId, setPickedListId] = useState<string | null>();
  const [pickedProjectId, setPickedProjectId] = useState<string | null>();
  const [dueTime, setDueTime] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<Repeat | null>(null);
  const [pickedPriority, setPickedPriority] = useState<Priority>();
  // Once a list or a priority was picked, "#" or "!" is only text.
  const tagOptions = {
    lists: pickedListId === undefined ? lists : [],
    priorities: pickedPriority === undefined,
  };
  const tag = parseTaskTags(title, tagOptions);
  const priority = pickedPriority ?? tag?.priority ?? NO_PRIORITY;
  const dueDate = pickedDate !== undefined ? pickedDate : defaultDate;
  const wantedListId =
    pickedListId !== undefined ? pickedListId : (tag?.listId ?? currentListId);
  // It may have been deleted in the meantime.
  const list = lists.find(({ id }) => id === wantedListId);
  const listId = list?.id ?? null;
  const wantedProjectId =
    pickedProjectId !== undefined ? pickedProjectId : currentProjectId;
  const projectId =
    projects.find(({ id }) => id === wantedProjectId)?.id ?? null;
  const suggestions = suggestTags(title, tagOptions).slice(0, MAX_SUGGESTIONS);
  const hint = tag
    ? `Adds "${tag.title}"${list ? ` to ${list.name}` : ""}${
        priority ? ` with a ${getPriorityLabel(priority).toLowerCase()}` : ""
      }.`
    : `Try "Call Anna ${lists.length > 0 ? `#${lists[0].name} ` : ""}!high".`;

  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      const newTitle = tag?.title ?? title.trim();
      offerUndo(null);
      const { id, error } = await addTaskAction({
        title: newTitle,
        notes,
        dueDate,
        dueTime,
        repeat,
        listId,
        projectId,
        priority,
        steps,
        files,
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
      onSubmit={(event) => (pending || uploading) && event.preventDefault()}
      onKeyDown={(event) => {
        if (
          event.key === "Tab" &&
          !event.shiftKey &&
          suggestions.length > 0 &&
          event.target instanceof HTMLTextAreaElement &&
          event.target.required
        ) {
          event.preventDefault();
          setTitle(suggestions[0].text);
        }
      }}
    >
      <TaskFields
        lists={lists}
        projects={projects}
        today={today}
        values={{
          title,
          notes,
          dueDate,
          dueTime,
          repeat,
          listId,
          projectId,
          priority,
          steps,
          files,
        }}
        onUploading={setUploading}
        onChange={(values) => {
          setTitle(values.title);
          setNotes(values.notes);
          setSteps(values.steps ?? []);
          setFiles(values.files ?? []);
          if (values.listId !== listId) {
            setPickedListId(values.listId);
          }
          if (values.projectId !== projectId) {
            setPickedProjectId(values.projectId);
          }
          if (values.priority !== priority) {
            setPickedPriority(values.priority);
          }
          if (values.dueDate !== dueDate) {
            setPickedDate(values.dueDate);
          }
          setDueTime(values.dueTime ?? null);
          setRepeat(values.repeat);
        }}
        titleRef={titleRef}
        errorId={messageId}
        invalid={state.error !== undefined}
      />
      <div className="sticky bottom-0 z-10 flex items-center gap-4 border-t bg-popover py-3 pr-3 pl-6 max-sm:flex-col max-sm:items-stretch max-sm:pl-3">
        <div
          id={messageId}
          aria-live="polite"
          className="min-w-0 flex-1 text-sm wrap-anywhere text-muted-foreground data-error:text-destructive max-sm:px-2"
          data-error={state.error ? "" : undefined}
        >
          {state.error ??
            (suggestions.length > 0 ? (
              <span className="-my-1 flex [scrollbar-width:none] items-center gap-1 overflow-x-auto pointer-coarse:-my-2">
                <span className="sr-only">Suggestions: </span>
                {suggestions.map(({ id, label, text }, index) => (
                  <button
                    key={id}
                    type="button"
                    tabIndex={-1}
                    className="flex h-7 max-w-40 shrink-0 items-center gap-1.5 rounded-md bg-foreground/6 px-2 transition-colors first-of-type:text-foreground hover:bg-foreground/10 hover:text-foreground pointer-coarse:h-9"
                    // Keeps the focus in the title.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setTitle(text)}
                  >
                    <span className="truncate">{label}</span>
                    {index === 0 && (
                      <kbd className="font-sans text-xs text-muted-foreground pointer-coarse:hidden">
                        Tab
                      </kbd>
                    )}
                  </button>
                ))}
              </span>
            ) : (
              hint
            ))}
        </div>
        <DialogActions>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" disabled={pending || uploading}>
            Add task
          </Button>
        </DialogActions>
      </div>
    </form>
  );
}
