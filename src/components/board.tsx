"use client";

import {
  useEffect,
  useId,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { PlusIcon } from "lucide-react";

import { moveOnBoardAction } from "@/app/actions";
import { DueSummary, TodayHead } from "@/components/board-head";
import { Count } from "@/components/count";
import { EmptyState } from "@/components/empty-state";
import { Glide } from "@/components/glide";
import { ListHeader } from "@/components/list-header";
import { useNewTask } from "@/components/new-task";
import { TaskItem } from "@/components/task-item";
import { Button } from "@/components/ui/button";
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
import { getDropIndex, startDrag, type Point } from "@/lib/drag";
import { useFoundTaskId } from "@/lib/found-task";
import type { Box } from "@/lib/glide";
import { cn } from "@/lib/utils";

type BoardTask = ListedTask & { completedOn: string | null };
/** Where the card would land. */
type Place = { column: ColumnId; beforeId: string | null };

/** How far next to the board a card is let go to stay where it was. */
const LEAVE_PX = 40;

const EMPTY: Record<ColumnId, string> = {
  todo: "Nothing to do. Add a task, or write one inside a page.",
  doing: "Nothing in progress. Drag a task here when you start on it.",
  done: "What you finish stays here for seven days.",
};

/** Finds the column at the pointer, and the card that the dragged one lies above. */
function findPlace(
  board: HTMLElement,
  id: string,
  pointer: Point,
  box: Box,
  showColumn: (column: ColumnId) => void,
): Place | undefined {
  const { left, right, top } = board.getBoundingClientRect();
  if (
    pointer.x < left - LEAVE_PX ||
    pointer.x > right + LEAVE_PX ||
    pointer.y < top - LEAVE_PX
  ) {
    return undefined;
  }
  // On small screens, the buttons lead to the other columns.
  const button = document
    .elementFromPoint(pointer.x, pointer.y)
    ?.closest<HTMLElement>("[data-shows]");
  if (button) {
    showColumn(button.dataset.shows as ColumnId);
  }
  const sections = [
    ...board.querySelectorAll<HTMLElement>("[data-column]"),
  ].filter((section) => section.checkVisibility());
  const section =
    sections.findLast(
      (section) => section.getBoundingClientRect().left <= pointer.x,
    ) ?? sections[0];
  const column = section.dataset.column as ColumnId;
  if (column === "done") {
    return { column, beforeId: null };
  }
  const list = section.querySelector("ul")!;
  const cards = [
    ...list.querySelectorAll<HTMLElement>("[data-task-id]"),
  ].filter((card) => card.dataset.taskId !== id);
  const { paddingTop, rowGap } = getComputedStyle(list);
  const start =
    list.getBoundingClientRect().top +
    Number.parseFloat(paddingTop) -
    list.scrollTop;
  const index = getDropIndex(
    cards.map((card) => card.offsetHeight),
    Number.parseFloat(rowGap),
    box.top + box.height / 2 - start,
  );
  return { column, beforeId: cards[index]?.dataset.taskId ?? null };
}

/** The tasks in columns. Small screens show one column at a time. */
export function Board({
  tasks: savedTasks,
  lists,
  list,
  today,
}: {
  tasks: BoardTask[];
  lists: List[];
  /** The list that all of the tasks are in, if it is the board of one. */
  list?: List;
  today: string;
}) {
  const [tasks, showChange] = useOptimistic(
    savedTasks,
    applyBoardChange<BoardTask>,
  );
  const [, startMove] = useTransition();
  const { setOpen: setNewTaskOpen } = useNewTask();
  const [shown, setShown] = useState<ColumnId>("todo");
  const foundId = useFoundTaskId();
  const [lastFoundId, setLastFoundId] = useState<string>();
  const [drag, setDrag] = useState<{ id: string; place?: Place }>();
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

  // A card that is dragged already holds the place where it would land.
  const shownTasks = useMemo(
    () =>
      drag?.place
        ? applyBoardChange(tasks, { id: drag.id, ...drag.place, today })
        : tasks,
    [tasks, drag, today],
  );
  const columns = COLUMNS.map((column) => ({
    ...column,
    tasks: shownTasks.filter((task) => getColumn(task) === column.id),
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

  function handlePointerDown(event: PointerEvent<HTMLElement>, task: Task) {
    const { id } = task;
    const from = getColumn(task);
    const ids = columns
      .find((column) => column.id === from)!
      .tasks.map(({ id }) => id);
    const home = ids[ids.indexOf(id) + 1] ?? null;

    startDrag<Place>(event.nativeEvent, event.currentTarget, {
      name: `task-${id}`,
      root: board.current!,
      findTarget: (pointer, box) => {
        const place = findPlace(board.current!, id, pointer, box, setShown);
        // Tasks in "Done" have the order in which they were completed.
        return place?.column === "done" && from === "done" ? undefined : place;
      },
      onTarget: (place) => setDrag({ id, place }),
      onEnd: (place) =>
        flushSync(() => {
          setDrag(undefined);
          if (place && (place.column !== from || place.beforeId !== home)) {
            move(id, place.column, place.beforeId);
          }
        }),
    });
  }

  return (
    <>
      {list ? (
        <ListHeader id={list.id} name={list.name}>
          <DueSummary tasks={tasks} today={today} />
        </ListHeader>
      ) : (
        <TodayHead tasks={tasks} today={today} />
      )}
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
            return (
              <section
                key={column}
                aria-labelledby={`${headingId}-${column}`}
                data-column={column}
                className={cn(
                  "min-h-48 min-w-0 flex-col rounded-xl bg-column data-[column=doing]:bg-column-doing data-[column=done]:bg-transparent lg:min-h-0 @2xl/board:flex",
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
                  className="flex flex-1 flex-col gap-2 px-2 pb-3 lg:overflow-y-auto @max-2xl/board:pt-2 compact:gap-1"
                >
                  {tasks.map((task) => {
                    const up = getStep(ids, task.id, "up");
                    const down = getStep(ids, task.id, "down");
                    return (
                      <TaskItem
                        key={task.id}
                        task={task}
                        lists={lists}
                        today={today}
                        hideList={!!list}
                        onPointerDown={handlePointerDown}
                        dragged={drag?.id === task.id}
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
                    );
                  })}
                  {column === "todo" && shownTasks.length === 0 ? (
                    <li className="px-2 pt-3 pb-6">
                      <EmptyState drawing="board" title="Room for your tasks">
                        Add the first one here, or write it inside a page.
                      </EmptyState>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-haspopup="dialog"
                        className="mt-4"
                        onClick={() => setNewTaskOpen(true)}
                      >
                        <PlusIcon />
                        Add a task
                      </Button>
                    </li>
                  ) : (
                    tasks.length === 0 && (
                      <li className="px-2 py-1 text-sm text-muted-foreground">
                        {EMPTY[column]}
                      </li>
                    )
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
        <Glide
          within={board}
          // The one that is dragged follows the pointer instead.
          selector="[data-glide]:not([data-dragged])"
          on={shownTasks}
        />
      </div>
    </>
  );
}
