"use client";

import {
  useId,
  useOptimistic,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";

import { moveOnBoardAction, setTaskCompletedAction } from "@/actions/tasks";
import {
  useLinkedTask,
  useLinks,
} from "@/components/editor/mentions/links-context";
import { TaskDialog } from "@/components/tasks/task-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import type { ListedTask } from "@/db/tasks/task-queries";
import { useDeleteTask } from "@/hooks/use-delete-task";
import { useServerChange } from "@/hooks/use-server-change";
import { useWaitingNotice } from "@/hooks/use-waiting-notice";
import { getWeekday } from "@/lib/dates/week";
import { TaskMention } from "@/lib/editor/extensions";
import { getColumn, isInProgress, type ColumnId } from "@/lib/tasks/board";

const circleClass =
  "absolute top-[0.12em] left-0 size-[1.05em] disabled:opacity-100 [&_svg]:size-[0.75em]";

/** A task within a sentence: its status, and its title, which opens it. */
export function TaskMentionLink({
  id,
  title,
  readOnly,
}: {
  id: string;
  title: string;
  readOnly?: boolean;
}) {
  const { task, added } = useLinkedTask(id);
  if (task && !readOnly) {
    return <LinkedTask task={task} />;
  }
  const shown = task ?? added;
  if (!shown) {
    return (
      <s className="task-mention" title="This task was deleted">
        {title}
      </s>
    );
  }
  const column = getColumn(shown);
  return (
    <span className="task-mention" data-done={column === "done" || undefined}>
      <span className="relative pl-[1.4em]">
        <Checkbox
          className={circleClass}
          data-weekday={shown.dueDate && getWeekday(shown.dueDate)}
          data-doing={isInProgress(column) ? "" : undefined}
          checked={column === "done"}
          aria-label={shown.title}
          disabled
        />
        {shown.title}
      </span>
    </span>
  );
}

function LinkedTask({ task }: { task: ListedTask }) {
  const { lists, projects, columns, today } = useLinks();
  const titleId = useId();
  const root = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [column, showColumn] = useOptimistic(getColumn(task));
  const [, startChange] = useServerChange();
  const deleteTask = useDeleteTask();
  const sayWaiting = useWaitingNotice();
  const done = column === "done";

  function handleToggle(next: boolean) {
    startChange(async () => {
      showColumn(getColumn({ ...task, completedAt: next ? new Date() : null }));
      sayWaiting(task, await setTaskCompletedAction(task.id, next));
    });
  }

  function handleColumn(to: ColumnId) {
    startChange(async () => {
      showColumn(to);
      sayWaiting(task, await moveOnBoardAction({ id: task.id, column: to }));
    });
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(true);
    }
  }

  return (
    <span
      ref={root}
      className="task-mention"
      data-done={done || undefined}
      data-glide={`mention-${task.id}`}
    >
      <span className="relative pl-[1.4em]">
        <Checkbox
          className={circleClass}
          aria-labelledby={titleId}
          data-weekday={task.dueDate && getWeekday(task.dueDate)}
          data-doing={isInProgress(column) ? "" : undefined}
          checked={done}
          onCheckedChange={handleToggle}
        />
        <span
          ref={titleRef}
          id={titleId}
          // Not a real button, which could not wrap like the text around it.
          role="button"
          tabIndex={0}
          aria-haspopup="dialog"
          className="cursor-pointer rounded-sm"
          onClick={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        >
          <span className="crossed-out" data-done={done || undefined}>
            {task.title}
          </span>
        </span>
      </span>
      <TaskDialog
        open={open}
        onOpenChange={setOpen}
        finalFocus={titleRef}
        card={root}
        task={task}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
        onColumn={handleColumn}
        onDelete={() => startChange(() => deleteTask(task))}
      />
    </span>
  );
}

const TaskMentionView = ({ node: { attrs } }: ReactNodeViewProps) => (
  <NodeViewWrapper as="span">
    <TaskMentionLink id={attrs.id} title={attrs.title} />
  </NodeViewWrapper>
);

/** The link with the current state of its task, for the editor. */
export const TaskMentionWithView = TaskMention.extend({
  addNodeView() {
    return ReactNodeViewRenderer(TaskMentionView, {
      as: "span",
      // The controls work on their own.
      stopEvent: () => true,
    });
  },
  addKeyboardShortcuts() {
    return {
      // Opens the selected task.
      Enter: ({ editor }) => {
        if (!editor.isActive(this.name)) {
          return false;
        }
        const element = editor.view.nodeDOM(editor.state.selection.from);
        if (element instanceof HTMLElement) {
          element.querySelector<HTMLElement>("[role=button]")?.click();
        }
        return true;
      },
    };
  },
});
