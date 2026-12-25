"use client";

import {
  useEffect,
  useId,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";
import { flushSync } from "react-dom";
import { NotebookTextIcon, PlusIcon } from "lucide-react";

import { moveStatusAction } from "@/actions/columns";
import { moveOnBoardAction } from "@/actions/tasks";
import { FilterButton } from "@/components/board/board-filter";
import { DueSummary, TodayHead } from "@/components/board/board-head";
import {
  ColumnDialogs,
  type ColumnDialog,
} from "@/components/board/column-dialogs";
import { ColumnMenu } from "@/components/board/column-menu";
import { SelectionBar } from "@/components/board/selection-bar";
import { ListHeader } from "@/components/lists/list-header";
import { ProjectHeader } from "@/components/projects/project-header";
import { Count } from "@/components/shared/count";
import { EmptyState } from "@/components/shared/empty-state";
import { Glide } from "@/components/shared/glide";
import { ViewLink } from "@/components/shared/view-link";
import { useNewTask } from "@/components/tasks/new-task";
import { TaskItem } from "@/components/tasks/task-item";
import { Button } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects";
import type { List, Task } from "@/db/schema";
import type { ListedTask } from "@/db/task-queries";
import { useChangeTasks } from "@/hooks/use-change-tasks";
import { useDuplicateTask } from "@/hooks/use-duplicate-task";
import { useServerChange } from "@/hooks/use-server-change";
import { useShortcut } from "@/hooks/use-shortcut";
import { useWaitingNotice } from "@/hooks/use-waiting-notice";
import type { DayCounts } from "@/lib/dates/year";
import { getDropIndex, startDrag, type Point } from "@/lib/motion/drag";
import type { Box } from "@/lib/motion/glide";
import { prefersLessMotion } from "@/lib/motion/motion";
import { isShowingNotes, toggleNotes } from "@/lib/projects/project-notes";
import {
  applyBoardChange,
  getColumn,
  getNeighbor,
  getNextCard,
  getRange,
  getStep,
  isInProgress,
  MAX_STATUSES,
  moveColumn,
  type Column,
  type ColumnId,
} from "@/lib/tasks/board";
import {
  isFiltering,
  matchesFilter,
  parseFilter,
  toFilterQuery,
  type BoardFilter,
} from "@/lib/tasks/board-filter";
import { useFoundTaskId } from "@/lib/tasks/found-task";
import type { TasksChange } from "@/lib/tasks/task-changes";
import { cn } from "@/lib/utils";

type BoardTask = ListedTask & { completedOn: string | null };
/** Where the card would land. */
type Place = { column: ColumnId; beforeId: string | null };

/** How far next to the board a card is let go to stay where it was. */
const LEAVE_PX = 40;

const getEmptyText = (column: ColumnId) =>
  column === "todo"
    ? "Nothing to do. Add a task, or write one inside a page."
    : column === "done"
      ? "What you finish stays here for seven days."
      : "Drag a task here.";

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
    showColumn(button.dataset.shows!);
  }
  const sections = [
    ...board.querySelectorAll<HTMLElement>("[data-column]"),
  ].filter((section) => section.checkVisibility());
  const section =
    sections.findLast(
      (section) => section.getBoundingClientRect().left <= pointer.x,
    ) ?? sections[0];
  const column = section.dataset.column!;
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

/** What stands for a card when it has the focus. */
const CARD_TITLE = "[role=button][aria-haspopup=dialog]";

const isArrow = (key: string) =>
  key === "ArrowUp" ||
  key === "ArrowDown" ||
  key === "ArrowLeft" ||
  key === "ArrowRight";

/** The tasks in columns. Small screens show one column at a time. */
export function Board({
  tasks: savedTasks,
  lists,
  projects,
  columns: savedColumns,
  list,
  project,
  today,
}: {
  tasks: BoardTask[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  /** The list that all of the tasks are in, if it is the board of one. */
  list?: List;
  /** The same for a project. */
  project?: ProjectSummary & {
    /** Of all its tasks, also those that were done long ago. */
    counts: DayCounts;
    notes: ReactNode;
  };
  today: string;
}) {
  const [allTasks, showChange] = useOptimistic(
    savedTasks,
    applyBoardChange<BoardTask>,
  );
  const [allColumns, showColumnMove] = useOptimistic(savedColumns, moveColumn);
  const searchParams = useSearchParams();
  // On the board of a list or project, all tasks are in it.
  const inList = !!list;
  const inProject = !!project;
  const choices = useMemo(
    () => ({
      lists: inList ? [] : lists,
      projects: inProject ? [] : projects,
    }),
    [inList, lists, inProject, projects],
  );
  const filter = useMemo(
    () => parseFilter(searchParams, choices),
    [searchParams, choices],
  );
  const tasks = useMemo(
    () => allTasks.filter((task) => matchesFilter(task, filter, today)),
    [allTasks, filter, today],
  );
  const [, startMove] = useServerChange();
  const sayWaiting = useWaitingNotice();
  const duplicate = useDuplicateTask();
  const { setOpen: setNewTaskOpen } = useNewTask();
  /** Of a filtered board, small screens show the first column that has something. */
  const getFirstColumn = (filter: BoardFilter) => {
    const found = allColumns.find(({ id }) =>
      allTasks.some(
        (task) => getColumn(task) === id && matchesFilter(task, filter, today),
      ),
    );
    return found?.id ?? "todo";
  };
  const [lastShown, setShown] = useState<ColumnId>(() =>
    isFiltering(filter) ? getFirstColumn(filter) : "todo",
  );
  // It may have been deleted since.
  const shown = allColumns.some(({ id }) => id === lastShown)
    ? lastShown
    : "todo";
  const foundId = useFoundTaskId();
  const [lastFoundId, setLastFoundId] = useState<string>();
  const [drag, setDrag] = useState<{ id: string; place?: Place }>();
  const board = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  // What gets the focus once the board has changed: the card itself or its menu.
  const focus = useRef<{ id: string; on: "card" | "menu"; next?: string }>(
    undefined,
  );
  const headingId = useId();
  const changeTasks = useChangeTasks({
    today,
    lists,
    projects,
    columns: allColumns,
  });
  const [selection, setSelection] = useState<{
    ids: string[];
    /** Where a range starts: the card that was selected last. */
    lastId?: string;
  }>({ ids: [] });
  // Some of them may be gone by now.
  const selected = tasks.filter(({ id }) => selection.ids.includes(id));
  const selecting = selected.length > 0;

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
  const glideOn = useMemo(
    () => [shownTasks, allColumns],
    [shownTasks, allColumns],
  );
  const columns = allColumns.map((column) => ({
    ...column,
    tasks: shownTasks.filter((task) => getColumn(task) === column.id),
  }));

  // The focus follows a card moved with its menu or dialog. If its column is not
  // shown, it goes to the button that shows it.
  useEffect(() => {
    const to = focus.current;
    const [card] = [to?.id, to?.next].flatMap(
      (id) => board.current?.querySelector(`[data-task-id="${id}"]`) ?? [],
    );
    if (to && card) {
      const column = card.closest("section")!;
      const target = column.checkVisibility()
        ? card.querySelector<HTMLElement>(
            to.on === "card" ? CARD_TITLE : '[aria-haspopup="menu"]',
          )
        : board.current!.querySelector<HTMLElement>(
            `[data-shows="${column.dataset.column}"]`,
          );
      target?.focus();
    }
    focus.current = undefined;
  }, [tasks, shown, selecting]);

  // The buttons may not all fit.
  useEffect(() => {
    const button = picker.current?.querySelector<HTMLElement>(
      `[data-shows="${shown}"]`,
    );
    if (button) {
      const middle = button.offsetLeft + button.offsetWidth / 2;
      picker.current!.scrollTo({
        left: middle - picker.current!.clientWidth / 2,
        behavior: prefersLessMotion() ? "auto" : "smooth",
      });
    }
  }, [shown, allColumns.length]);

  const [dialog, setDialog] = useState<ColumnDialog>();
  // A column that was added appears. Those that were there from the start do not.
  const [knownIds, setKnownIds] = useState(() =>
    savedColumns.map(({ id }) => id),
  );
  const canAdd = allColumns.length < MAX_STATUSES + 2;

  const openDialog = (kind: ColumnDialog["kind"], column: Column) =>
    setDialog({ kind, column, open: true });

  function moveStatus(column: Column, beforeId: string | null) {
    const { id, title } = column;
    startMove(async () => {
      showColumnMove({ id, beforeId });
      const place = moveColumn(allColumns, { id, beforeId }).findIndex(
        (column) => column.id === id,
      );
      setMoved(`Moved "${title}" to ${place + 1} of ${allColumns.length}`);
      await moveStatusAction(id, beforeId);
    });
  }

  function renderColumnMenu(id: ColumnId, className: string) {
    const column = allColumns.find((column) => column.id === id)!;
    const ids = allColumns.map(({ id }) => id).filter(isInProgress);
    const left = getStep(ids, id, "up");
    const right = getStep(ids, id, "down");
    return (
      <ColumnMenu
        title={column.title}
        className={className}
        onRename={() => openDialog("rename", column)}
        onAdd={canAdd ? () => openDialog("new", column) : undefined}
        move={
          isInProgress(id)
            ? {
                onLeft: left && (() => moveStatus(column, left.beforeId)),
                onRight: right && (() => moveStatus(column, right.beforeId)),
              }
            : undefined
        }
        onDelete={
          isInProgress(id) ? () => openDialog("delete", column) : undefined
        }
      />
    );
  }

  // What a screen reader says after a card was moved with the keyboard.
  const [moved, setMoved] = useState("");

  function move(id: string, column: ColumnId, beforeId?: string | null) {
    startMove(async () => {
      showChange({ id, column, beforeId, today });
      const blockers = await moveOnBoardAction({ id, column, beforeId });
      const task = tasks.find((task) => task.id === id);
      if (task) {
        sayWaiting(task, blockers);
      }
    });
  }

  /** Selects a card or takes it out, or selects all from the last one to it. */
  function select(id: string, range = false) {
    const ids = columns
      .find(({ tasks }) => tasks.some((task) => task.id === id))!
      .tasks.map(({ id }) => id);
    setSelection(({ ids: before, lastId }) => {
      if (range) {
        const added = getRange(ids, lastId ?? id, id);
        return { ids: [...new Set([...before, ...added])], lastId: id };
      }
      return before.includes(id)
        ? { ids: before.filter((other) => other !== id) }
        : { ids: [...before, id], lastId: id };
    });
  }

  /** The bar takes the focus with it, unless a card has it already. */
  function clearSelection() {
    if (!board.current!.contains(document.activeElement)) {
      focus.current = { id: selected[0].id, on: "card" };
    }
    setSelection({ ids: [] });
  }

  function changeSelected(change: TasksChange) {
    const ids = selected.map(({ id }) => id);
    clearSelection();
    startMove(async () => {
      showChange({ ids, change, today });
      await changeTasks(selected, change);
    });
  }

  useShortcut("Escape", () => {
    if (!selecting) {
      return false;
    }
    clearSelection();
  });

  /** Keeps the focus at a card, or gives it to the next one if the card leaves. */
  function keepFocus(id: string) {
    const ids = columns
      .find(({ tasks }) => tasks.some((task) => task.id === id))!
      .tasks.map(({ id }) => id);
    focus.current = { id, on: "menu", next: getNeighbor(ids, id) };
  }

  function moveFromMenu(...args: Parameters<typeof move>) {
    keepFocus(args[0]);
    move(...args);
  }

  function changeOne(task: BoardTask, change: TasksChange) {
    keepFocus(task.id);
    startMove(async () => {
      showChange({ ids: [task.id], change, today });
      await changeTasks([task], change);
    });
  }

  function focusCard(id: string) {
    const card = board.current!.querySelector(`[data-task-id="${id}"]`)!;
    const column = card.closest<HTMLElement>("section")!;
    if (column.checkVisibility()) {
      card.querySelector<HTMLElement>(CARD_TITLE)?.focus();
    } else {
      focus.current = { id, on: "card" };
      setShown(column.dataset.column!);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as Element;
    const id = target.closest<HTMLElement>("[data-task-id]")?.dataset.taskId;
    const { key, altKey, shiftKey } = event;
    if (
      !id ||
      // Keys in the menu and the dialog of a task also arrive here.
      !board.current!.contains(target) ||
      !target.matches(`${CARD_TITLE}, [role=checkbox]`) ||
      event.metaKey ||
      event.ctrlKey
    ) {
      return;
    }
    const from = columns.find(({ tasks }) => tasks.some((t) => t.id === id))!;
    const to = altKey ? undefined : allColumns[Number(key) - 1];
    if (key === "x" && !altKey) {
      select(id);
    } else if (key === "d" && !altKey && !selecting) {
      startMove(() => duplicate(from.tasks.find((task) => task.id === id)!));
    } else if (to && selecting) {
      focus.current = { id, on: "card" };
      changeSelected({ column: to.id });
    } else if (to) {
      if (to.id !== from.id) {
        focus.current = { id, on: "card" };
        // Where only one column is shown, it follows the card.
        setShown(to.id);
        move(id, to.id);
        const { title } = from.tasks.find((task) => task.id === id)!;
        setMoved(`Moved "${title}" to ${to.title}`);
      }
    } else if (!isArrow(key)) {
      return;
    } else if (altKey) {
      const step =
        key === "ArrowUp" || key === "ArrowDown"
          ? getStep(
              from.tasks.map(({ id }) => id),
              id,
              key === "ArrowUp" ? "up" : "down",
            )
          : undefined;
      // Tasks in "Done" have the order in which they were completed.
      if (step && from.id !== "done") {
        focus.current = { id, on: "card" };
        move(id, from.id, step.beforeId);
        const index = from.tasks.findIndex((task) => task.id === id);
        const place = index + (key === "ArrowUp" ? 0 : 2);
        const { title } = from.tasks[index];
        setMoved(`Moved "${title}" to ${place} of ${from.tasks.length}`);
      }
    } else {
      const next = getNextCard(
        [...board.current!.querySelectorAll("section")].map((column) =>
          [...column.querySelectorAll<HTMLElement>("[data-task-id]")].map(
            (card) => {
              const { top, height } = card.getBoundingClientRect();
              return { id: card.dataset.taskId!, middle: top + height / 2 };
            },
          ),
        ),
        id,
        key,
      );
      if (next) {
        // Takes in what lies between, like Shift and a click.
        if (shiftKey && (key === "ArrowUp" || key === "ArrowDown")) {
          setSelection(({ ids }) => ({
            ids: [...new Set([...ids, id, next])],
            lastId: next,
          }));
        }
        focusCard(next);
      }
    }
    event.preventDefault();
  }

  // The first arrow key leads to the board.
  useShortcut("ArrowDown", () => {
    const first = [
      ...columns.filter(({ id }) => id === shown),
      ...columns,
    ].find(({ tasks }) => tasks.length > 0)?.tasks[0];
    if (
      document.activeElement !== document.body ||
      !first ||
      !board.current!.checkVisibility()
    ) {
      return false;
    }
    focusCard(first.id);
  });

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

  function setFilter(filter: BoardFilter) {
    // The tasks are all here already, so only the address changes.
    window.history.replaceState(
      null,
      "",
      window.location.pathname + toFilterQuery(filter),
    );
    const isShown = (task: BoardTask) =>
      getColumn(task) === shown && matchesFilter(task, filter, today);
    if (isFiltering(filter) && !allTasks.some(isShown)) {
      setShown(getFirstColumn(filter));
    }
  }

  const summary = {
    // Counts what could be due, whether or not the rest is shown.
    tasks: allTasks.filter((task) =>
      matchesFilter(task, { ...filter, due: [] }, today),
    ),
    today,
    filter,
    onFilter: setFilter,
  };
  const filterButton = (
    <FilterButton filter={filter} onChange={setFilter} {...choices} />
  );
  const showsNotes = inProject && isShowingNotes(searchParams);
  const countDone = (tasks: BoardTask[]) =>
    tasks.filter(({ completedAt }) => completedAt).length;

  return (
    <>
      {list ? (
        <ListHeader list={list} action={filterButton}>
          <DueSummary {...summary} />
        </ListHeader>
      ) : project ? (
        <ProjectHeader
          project={project}
          counts={{
            open: allTasks.length - countDone(allTasks),
            // The board only has the latest ones.
            done:
              project.counts.done - countDone(savedTasks) + countDone(allTasks),
          }}
          today={today}
        >
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={showsNotes}
            className="aria-pressed:bg-foreground/8 max-md:size-9 max-md:px-0 beside:hidden max-md:[&_svg]:size-4.5"
            onClick={() =>
              window.history.replaceState(
                null,
                "",
                window.location.pathname + toggleNotes(searchParams),
              )
            }
          >
            <NotebookTextIcon />
            <span className="max-md:sr-only">Notes</span>
          </Button>
          <span className={cn("contents", showsNotes && "max-beside:hidden")}>
            {filterButton}
          </span>
        </ProjectHeader>
      ) : (
        <TodayHead {...summary}>{filterButton}</TodayHead>
      )}
      <p role="status" className="sr-only">
        {moved}
      </p>
      <div className="flex flex-col lg:min-h-0 lg:flex-1 beside:flex-row">
        <div
          ref={board}
          onKeyDown={handleKeyDown}
          className={cn(
            "@container/board flex min-w-0 flex-col gap-2 lg:min-h-0 lg:flex-1",
            showsNotes && "max-beside:hidden",
          )}
        >
          <div
            data-column-picker=""
            className="flex items-center gap-1 @2xl/board:hidden"
          >
            <div
              ref={picker}
              role="group"
              aria-label="Column to show"
              className="relative flex min-w-0 flex-1 [scrollbar-width:none] gap-4 overflow-x-auto"
            >
              {columns.map(({ id, title, tasks }) => (
                <button
                  key={id}
                  type="button"
                  data-shows={id}
                  aria-pressed={id === shown}
                  className="h-11 min-w-max text-lg font-medium tracking-tight text-muted-foreground transition-[color,box-shadow] focus-visible:-outline-offset-2 aria-pressed:text-foreground aria-pressed:shadow-[inset_0_-2px_var(--foreground)]"
                  onClick={() => setShown(id)}
                >
                  <span className="inline-block max-w-40 truncate align-bottom">
                    {title}
                  </span>{" "}
                  <Count
                    value={tasks.length}
                    className="font-normal text-muted-foreground"
                  />
                </button>
              ))}
            </div>
            {renderColumnMenu(shown, "size-9 rounded-lg")}
          </div>
          <div className="flex flex-col gap-2 lg:min-h-0 lg:flex-1 @2xl/board:flex-row @2xl/board:gap-5.5 @2xl/board:overflow-x-auto @2xl/board:overflow-y-hidden">
            {columns.map(({ id: column, title, tasks }) => {
              const ids = tasks.map(({ id }) => id);
              return (
                <section
                  key={column}
                  aria-labelledby={`${headingId}-${column}`}
                  data-column={column}
                  data-doing={isInProgress(column) ? "" : undefined}
                  className={cn(
                    "relative min-h-48 min-w-0 flex-col lg:min-h-0 @2xl/board:flex @2xl/board:min-w-51 @2xl/board:flex-1",
                    column === shown ? "flex" : "hidden",
                    !knownIds.includes(column) &&
                      "animate-in duration-calm ease-settle zoom-in-95 fade-in",
                  )}
                  data-glide={`column-${column}`}
                  onAnimationEnd={({ target, currentTarget }) => {
                    if (target === currentTarget) {
                      setKnownIds((ids) => [...ids, column]);
                    }
                  }}
                >
                  <h2
                    id={`${headingId}-${column}`}
                    className="flex shrink-0 items-baseline gap-2 pr-8 pb-3 text-lg font-semibold tracking-tight @max-2xl/board:sr-only"
                  >
                    <span className="truncate">{title}</span>{" "}
                    <Count
                      value={tasks.length}
                      className="font-normal text-muted-foreground"
                    />
                  </h2>
                  {renderColumnMenu(
                    column,
                    "absolute top-0 right-0 @max-2xl/board:hidden",
                  )}
                  <ul
                    data-glide-clip=""
                    className="flex flex-1 flex-col gap-0.5 rounded-t-xl pb-3 lg:overflow-y-auto"
                  >
                    {tasks.map((task) => {
                      const up = getStep(ids, task.id, "up");
                      const down = getStep(ids, task.id, "down");
                      return (
                        <TaskItem
                          key={task.id}
                          task={task}
                          lists={lists}
                          projects={projects}
                          columns={allColumns}
                          today={today}
                          hideList={inList}
                          hideProject={inProject}
                          onPointerDown={
                            selecting ? undefined : handlePointerDown
                          }
                          dragged={drag?.id === task.id}
                          onMove={(_, dueDate) => changeOne(task, { dueDate })}
                          onRemove={() => {
                            keepFocus(task.id);
                            showChange({ id: task.id, deleted: true });
                          }}
                          board={{
                            selected: selecting
                              ? selection.ids.includes(task.id)
                              : undefined,
                            onSelect: (range) => select(task.id, range),
                            onColumn: (to) => moveFromMenu(task.id, to),
                            onPriority: (priority) =>
                              changeOne(task, { priority }),
                            onUp:
                              up &&
                              (() =>
                                moveFromMenu(task.id, column, up.beforeId)),
                            onDown:
                              down &&
                              (() =>
                                moveFromMenu(task.id, column, down.beforeId)),
                          }}
                        />
                      );
                    })}
                    {column === "todo" && allTasks.length === 0 ? (
                      <li className="pt-3 pb-6">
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
                        <li className="py-1 text-sm text-muted-foreground">
                          {isFiltering(filter)
                            ? "Nothing here with this filter."
                            : getEmptyText(column)}
                        </li>
                      )
                    )}
                    {column === "done" && (
                      <li className="pt-3 text-sm">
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
            {canAdd && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="New status"
                title="New status"
                aria-haspopup="dialog"
                className="-mt-0.5 -ml-3 text-muted-foreground @max-2xl/board:hidden"
                onClick={() => openDialog("new", allColumns.at(-1)!)}
              >
                <PlusIcon />
              </Button>
            )}
          </div>
          <Glide
            // With more or fewer columns, all of them have another width.
            key={allColumns.length}
            within={board}
            // The one that is dragged follows the pointer instead.
            selector="[data-glide]:not([data-dragged])"
            on={glideOn}
          />
        </div>
        {project && (
          <aside
            aria-label="Notes"
            className={cn(
              // The room around the text is for the handles of the blocks and the menus of
              // tasks, which it would cut off otherwise.
              "mx-auto w-full max-w-2xl md:max-w-194 md:px-13 lg:min-h-0 lg:overflow-y-auto beside:-mr-7 beside:w-112 beside:shrink-0 beside:pr-7",
              !showsNotes && "max-beside:hidden",
            )}
          >
            {project.notes}
          </aside>
        )}
      </div>
      {dialog && (
        <ColumnDialogs
          dialog={dialog}
          onDialog={setDialog}
          columns={allColumns}
          board={board}
          onAdded={setShown}
        />
      )}
      <SelectionBar
        count={selected.length}
        lists={lists}
        projects={projects}
        columns={allColumns}
        today={today}
        onChange={changeSelected}
        onClear={clearSelection}
      />
    </>
  );
}
