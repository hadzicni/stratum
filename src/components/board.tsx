"use client";

import {
  Fragment,
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type DragEvent,
} from "react";

import { moveOnBoardAction } from "@/app/actions";
import { Count } from "@/components/count";
import { Glide } from "@/components/glide";
import { TaskItem } from "@/components/task-item";
import { ViewLink } from "@/components/view-link";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/tasks";
import {
  applyBoardChange,
  COLUMNS,
  getColumn,
  getNeighbor,
  getStep,
  type ColumnId,
} from "@/lib/board";
import { useFoundTaskId } from "@/lib/found-task";
import { cn } from "@/lib/utils";

type BoardTask = ListedTask & { completedOn: string | null };
type Drop = { column: ColumnId; beforeId: string | null };

const EMPTY: Record<ColumnId, string> = {
  todo: "Nothing to do. Add a task, or write one inside a page.",
  doing: "What you are working on right now.",
  done: "What you finished in the last seven days.",
};

/** The tasks in columns. Small screens show one column at a time. */
export function Board({
  tasks: savedTasks,
  lists,
  today,
  hideList,
}: {
  tasks: BoardTask[];
  lists: List[];
  today: string;
  hideList: boolean;
}) {
  const [tasks, showChange] = useOptimistic(
    savedTasks,
    applyBoardChange<BoardTask>,
  );
  const [, startMove] = useTransition();
  const [shown, setShown] = useState<ColumnId>("todo");
  const foundId = useFoundTaskId();
  const [lastFoundId, setLastFoundId] = useState<string>();
  const [dragged, setDragged] = useState<Task>();
  const [drop, setDrop] = useState<Drop>();
  const board = useRef<HTMLDivElement>(null);
  const focusId = useRef<string>(undefined);
  const headingId = useId();

  // Small screens show the column of a task that was just searched for.
  if (foundId !== lastFoundId) {
    setLastFoundId(foundId);
    const found = tasks.find(({ id }) => id === foundId);
    if (found) {
      setShown(getColumn(found));
    }
  }

  const columns = COLUMNS.map((column) => ({
    ...column,
    tasks: tasks.filter((task) => getColumn(task) === column.id),
  }));

  // The focus follows a card moved with its menu or dialog. If its column is not
  // shown, it goes to the button that shows it.
  useEffect(() => {
    const card =
      focusId.current &&
      board.current?.querySelector(`[data-task-id="${focusId.current}"]`);
    if (card) {
      const column = card.closest("section")!;
      const target = column.checkVisibility()
        ? card.querySelector<HTMLElement>('[aria-haspopup="menu"]')
        : board.current!.querySelector<HTMLElement>(
            `[data-shows="${column.dataset.column}"]`,
          );
      target?.focus();
    }
    focusId.current = undefined;
  }, [tasks]);

  function move(id: string, column: ColumnId, beforeId?: string | null) {
    startMove(async () => {
      showChange({ id, column, beforeId, today });
      await moveOnBoardAction({ id, column, beforeId });
    });
  }

  function moveFromMenu(...args: Parameters<typeof move>) {
    focusId.current = args[0];
    move(...args);
  }

  function handleDrag(task?: Task) {
    setDragged(task);
    setDrop(undefined);
  }

  /** Finds the card that the dragged one would lie above. */
  function getDrop(event: DragEvent, column: ColumnId): Drop {
    const cards = [
      ...event.currentTarget.querySelectorAll<HTMLElement>("[data-task-id]"),
    ].filter((card) => card.dataset.taskId !== dragged?.id);
    const next =
      column !== "done" &&
      cards.find((card) => {
        const { top, height } = card.getBoundingClientRect();
        return event.clientY < top + height / 2;
      });
    return { column, beforeId: (next && next.dataset.taskId) || null };
  }

  function getDropProps(column: ColumnId) {
    if (!dragged || (column === "done" && dragged.completedAt)) {
      return;
    }
    const accept = (event: DragEvent) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const next = getDrop(event, column);
      setDrop((current) =>
        current?.column === next.column && current.beforeId === next.beforeId
          ? current
          : next,
      );
    };
    return {
      onDragEnter: accept,
      onDragOver: accept,
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDrop((current) =>
            current?.column === column ? undefined : current,
          );
        }
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        const { beforeId } = getDrop(event, column);
        // The card leaves its column, and with it the end of the drag.
        handleDrag();
        const ids = columns
          .find(({ id }) => id === column)!
          .tasks.map(({ id }) => id);
        const index = ids.indexOf(dragged.id);
        if (index === -1 || (ids[index + 1] ?? null) !== beforeId) {
          move(dragged.id, column, beforeId);
        }
      },
    };
  }

  return (
    <div
      ref={board}
      className="@container/board flex flex-col gap-2 lg:min-h-0 lg:flex-1"
    >
      <div
        role="group"
        aria-label="Column to show"
        className="flex gap-1 rounded-xl bg-column p-1 @2xl/board:hidden"
      >
        {columns.map(({ id, title, tasks }) => (
          <button
            key={id}
            type="button"
            data-shows={id}
            aria-pressed={id === shown}
            className="h-10 flex-1 rounded-lg text-sm font-medium text-muted-foreground transition-colors aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-card"
            onClick={() => setShown(id)}
          >
            {title}{" "}
            <Count
              value={tasks.length}
              className="font-normal text-muted-foreground"
            />
          </button>
        ))}
      </div>
      <div className="grid gap-2 lg:min-h-0 lg:flex-1 @2xl/board:grid-cols-3">
        {columns.map(({ id: column, title, tasks }) => {
          const ids = tasks.map(({ id }) => id);
          const line = drop?.column === column && column !== "done" && (
            <li
              aria-hidden="true"
              className="pointer-events-none -my-[5px] h-0.5 shrink-0 rounded-full bg-primary"
            />
          );
          return (
            <section
              key={column}
              aria-labelledby={`${headingId}-${column}`}
              data-column={column}
              data-drop={drop?.column === column ? "" : undefined}
              {...getDropProps(column)}
              className={cn(
                "min-h-48 min-w-0 flex-col rounded-xl bg-column transition-shadow data-drop:inset-ring data-drop:inset-ring-input lg:min-h-0 @2xl/board:flex",
                column === shown ? "flex" : "hidden",
              )}
            >
              <h2
                id={`${headingId}-${column}`}
                className="flex shrink-0 items-baseline gap-2 px-4 pt-3.5 pb-2.5 text-sm font-semibold @max-2xl/board:sr-only"
              >
                {title}{" "}
                <Count
                  value={tasks.length}
                  className="font-normal text-muted-foreground"
                />
              </h2>
              <ul
                data-glide-clip=""
                className="flex flex-1 flex-col gap-2 px-2 pb-3 lg:overflow-y-auto @max-2xl/board:pt-2"
              >
                {tasks.map((task) => {
                  const up = getStep(ids, task.id, "up");
                  const down = getStep(ids, task.id, "down");
                  return (
                    <Fragment key={task.id}>
                      {drop?.beforeId === task.id && line}
                      <TaskItem
                        task={task}
                        lists={lists}
                        today={today}
                        hideList={hideList}
                        onDrag={handleDrag}
                        onRemove={() => {
                          focusId.current = getNeighbor(ids, task.id);
                          showChange({ id: task.id, deleted: true });
                        }}
                        board={{
                          onColumn: (to) => moveFromMenu(task.id, to),
                          onUp:
                            up &&
                            (() => moveFromMenu(task.id, column, up.beforeId)),
                          onDown:
                            down &&
                            (() =>
                              moveFromMenu(task.id, column, down.beforeId)),
                        }}
                      />
                    </Fragment>
                  );
                })}
                {!drop?.beforeId && line}
                {tasks.length === 0 && (
                  <li className="px-2 py-1 text-sm text-muted-foreground">
                    {EMPTY[column]}
                  </li>
                )}
                {column === "done" && (
                  <li className="px-2 pt-1 text-sm">
                    <ViewLink
                      href="/completed"
                      className="rounded-sm text-muted-foreground underline decoration-foreground/30 underline-offset-3 hover:text-foreground"
                    >
                      All completed tasks
                    </ViewLink>
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
      <Glide within={board} on={tasks} />
    </div>
  );
}
