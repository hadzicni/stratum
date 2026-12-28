"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { NodeSelection } from "@tiptap/pm/state";
import { insertPoint } from "@tiptap/pm/transform";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type Editor,
  type ReactNodeViewProps,
} from "@tiptap/react";

import { addPageTaskAction } from "@/actions/pages";
import { restoreTaskAction } from "@/actions/tasks";
import { usePageTasks } from "@/components/editor/page-tasks";
import { focusEditor } from "@/components/editor/position";
import { useOfferUndo } from "@/components/shared/undo";
import { PriorityTag } from "@/components/tasks/priority-mark";
import { TaskItem } from "@/components/tasks/task-item";
import { Button } from "@/components/ui/button";
import type { Task } from "@/db/schema";
import { usePasteLimit } from "@/hooks/use-paste-limit";
import { useServerChange } from "@/hooks/use-server-change";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import { TaskBlock } from "@/lib/editor/extensions";
import { MAX_TITLE_LENGTH } from "@/lib/tasks/task-input";
import { parseTaskTags } from "@/lib/tasks/task-tags";
import { isTouch } from "@/lib/utils";

/**
 * The tasks seen in this tab, by block. A block that was just added or pasted
 * shows its task before the page is saved and loaded again.
 */
const seenTasks = new Map<string, Task>();

function TaskBlockView(props: ReactNodeViewProps) {
  const { id } = props.node.attrs;
  return (
    <NodeViewWrapper className="whitespace-normal">
      {id === null ? <NewTask {...props} /> : <AddedTask {...props} id={id} />}
    </NodeViewWrapper>
  );
}

function AddedTask({
  id,
  node,
  editor,
  getPos,
  deleteNode,
}: ReactNodeViewProps & { id: string }) {
  const offerUndo = useOfferUndo();
  const { pageId, tasks, lists, projects, columns, today, unsaved } =
    usePageTasks();
  const [restoring, startRestore] = useServerChange();
  const loaded = tasks.find(({ blockId }) => blockId === id);
  const task =
    unsaved && (!loaded || loaded.deletedAt)
      ? (seenTasks.get(id) ?? loaded)
      : loaded;

  useEffect(() => {
    if (loaded && !loaded.deletedAt) {
      seenTasks.set(id, loaded);
    } else if (!unsaved) {
      seenTasks.delete(id);
    }
  }, [id, loaded, unsaved]);

  // Saving the page then deletes the task, or restores it.
  function handleDelete(task: Task) {
    const pos = getPos() ?? 0;
    deleteNode();
    if (!isTouch()) {
      editor.view.focus();
    }
    offerUndo({
      message: `Deleted "${task.title}"`,
      undo: async () => {
        if (editor.isDestroyed) {
          await restoreTaskAction(task.id);
          return;
        }
        const { tr, doc } = editor.state;
        if (getTaskIds(doc.toJSON()).includes(id)) {
          // Already back, by keyboard.
          return;
        }
        const end = doc.content.size;
        const place = insertPoint(doc, Math.min(pos, end), node.type) ?? end;
        editor.view.dispatch(tr.insert(place, node));
      },
    });
  }

  if (task && !task.deletedAt) {
    return (
      <TaskItem
        as="div"
        task={task}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
        hideProject={projects.some((project) => project.pageId === pageId)}
        onDelete={() => handleDelete(task)}
      />
    );
  }
  if (!task && unsaved) {
    return <div className="h-9" />;
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2 rounded-md px-2 py-1 text-muted-foreground">
      <span className="mr-auto min-w-0 wrap-anywhere">
        {task ? (
          <>
            Deleted: <s>{task.title}</s>
          </>
        ) : (
          "This task was deleted."
        )}
      </span>
      {task && (
        <Button
          variant="ghost"
          size="sm"
          disabled={restoring}
          onClick={() => startRestore(() => restoreTaskAction(task.id))}
        >
          Restore
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={deleteNode}>
        Remove
      </Button>
    </div>
  );
}

function insertNewTask(editor: Editor, pos: number) {
  const { tr, schema } = editor.state;
  tr.insert(pos, schema.nodes.task.create());
  editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
}

/** A line to type a new task into. */
function NewTask({ node, editor, getPos, selected }: ReactNodeViewProps) {
  const { pageId, lists, onAdded } = usePageTasks();
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const checkPaste = usePasteLimit();
  const [title, setTitle] = useState<string>(node.attrs.text);
  const [error, setError] = useState<string>();
  const [adding, startAdd] = useServerChange();
  const tag = parseTaskTags(title, { lists });
  const list = lists.find(({ id }) => id === tag?.listId);

  useEffect(() => {
    // Not when the page opens with this line as its first.
    if (
      selected &&
      !editor.isDestroyed &&
      editor.view.dom.contains(document.activeElement)
    ) {
      // After the editor, which takes the focus back in the next frame.
      const frame = requestAnimationFrame(() => input.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [selected, editor]);

  /** Keeps what is typed in the page, so that it is still there after leaving it. */
  function handleChange(text: string) {
    setTitle(text);
    setError(undefined);
    const pos = getPos();
    if (pos !== undefined) {
      editor.view.dispatch(
        editor.state.tr
          .setNodeAttribute(pos, "text", text)
          .setMeta("addToHistory", false),
      );
    }
  }

  function add() {
    if (adding || !title.trim()) {
      return;
    }
    startAdd(async () => {
      const blockId = crypto.randomUUID();
      const result = await addPageTaskAction(pageId, blockId, {
        title: tag?.title ?? title,
        notes: null,
        dueDate: null,
        repeat: null,
        listId: list?.id ?? null,
        priority: tag?.priority,
      });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      seenTasks.set(blockId, result.task);
      onAdded(title, blockId);
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const pos = getPos();
    if (pos === undefined || event.nativeEvent.isComposing) {
      return;
    }
    const end = pos + node.nodeSize;
    const { key, currentTarget } = event;
    if (key === "Enter" && title.trim()) {
      add();
      insertNewTask(editor, end);
    } else if (
      (key === "Enter" || key === "Backspace") &&
      currentTarget.value === ""
    ) {
      // An empty line turns back into text.
      editor
        .chain()
        .insertContentAt({ from: pos, to: end }, { type: "paragraph" })
        .setTextSelection(pos + 1)
        .focus()
        .run();
    } else if (key === "ArrowUp" && pos > 0) {
      editor.commands.focus(pos - 1);
    } else if (key === "ArrowDown") {
      editor.commands.focus(end + 1);
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <div data-task-row="" className="@container/task px-2 py-1.5">
      {/* As in a task, the details are below the title where it is narrow. */}
      <div className="flex items-baseline gap-x-3 gap-y-0.5 @max-md/task:flex-wrap">
        <span
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 self-start rounded-full border-[1.5px] border-dashed border-day/75"
        />
        <input
          ref={input}
          data-new-task=""
          className="min-w-0 flex-1 bg-transparent text-ellipsis outline-none placeholder:text-muted-foreground @max-md/task:basis-[calc(100%-2rem)]"
          aria-label="New task"
          aria-invalid={error !== undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder="Add a task"
          autoComplete="off"
          maxLength={MAX_TITLE_LENGTH}
          onPaste={checkPaste}
          value={title}
          readOnly={adding}
          onChange={(event) => handleChange(event.currentTarget.value)}
          onKeyDown={handleKeyDown}
          onBlur={add}
        />
        {(list || tag?.priority) && (
          <span className="flex shrink-0 gap-2.5 text-sm text-muted-foreground @max-md/task:ml-8 @md/task:mr-7.5">
            {tag?.priority && <PriorityTag priority={tag.priority} />}
            {list && <span className="max-w-32 truncate">{list.name}</span>}
          </span>
        )}
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="pl-7.5 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

/** The task block with its controls, for the editor. */
export const TaskBlockWithView = TaskBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(TaskBlockView, {
      // The controls work on their own.
      stopEvent: () => true,
    });
  },
  addKeyboardShortcuts() {
    const withSelectedTask =
      (run: (editor: Editor, selection: NodeSelection) => void) =>
      ({ editor }: { editor: Editor }) => {
        const { selection } = editor.state;
        if (
          !(selection instanceof NodeSelection) ||
          selection.node.type !== this.type
        ) {
          return false;
        }
        run(editor, selection);
        return true;
      };
    return {
      // Completes the task.
      Space: withSelectedTask((editor, { from }) => {
        const element = editor.view.nodeDOM(from);
        if (element instanceof HTMLElement) {
          element.querySelector<HTMLElement>("[role=checkbox]")?.click();
        }
      }),
      // Adds another one below.
      Enter: withSelectedTask((editor, { node, to }) => {
        if (node.attrs.id === null) {
          focusEditor(editor);
        } else {
          insertNewTask(editor, to);
        }
      }),
    };
  },
});
