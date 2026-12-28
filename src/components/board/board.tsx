"use client";

import {
  useMemo,
  useOptimistic,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import { flushSync } from "react-dom";
import { PlusIcon } from "lucide-react";

import {
  foldColumnAction,
  limitColumnAction,
  moveStatusAction,
} from "@/actions/columns";
import { saveArrangementAction } from "@/actions/settings";
import { moveOnBoardAction } from "@/actions/tasks";
import { BoardColumn, CardGroup } from "@/components/board/board-column";
import { BoardHead, type BoardProject } from "@/components/board/board-head";
import {
  ColumnDialogs,
  type ColumnDialog,
} from "@/components/board/column-dialogs";
import { ColumnMenu } from "@/components/board/column-menu";
import { ColumnPicker } from "@/components/board/column-picker";
import { findPlace, type Place } from "@/components/board/find-place";
import { SelectionBar } from "@/components/board/selection-bar";
import { useBoardKeys } from "@/components/board/use-board-keys";
import { useCardFocus } from "@/components/board/use-card-focus";
import { useCardSelection } from "@/components/board/use-card-selection";
import { useDatePreferences } from "@/components/shared/date-preferences";
import { Glide } from "@/components/shared/glide";
import { useNewTask } from "@/components/tasks/new-task";
import { TaskItem } from "@/components/tasks/task-item";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import type { BoardTask } from "@/db/tasks/task-queries";
import { useChangeTasks } from "@/hooks/use-change-tasks";
import { useDuplicateTask } from "@/hooks/use-duplicate-task";
import { useServerChange } from "@/hooks/use-server-change";
import { useShortcut } from "@/hooks/use-shortcut";
import { useWaitingNotice } from "@/hooks/use-waiting-notice";
import { startDrag } from "@/lib/motion/drag";
import { isShowingNotes } from "@/lib/projects/project-notes";
import {
  applyBoardChange,
  applyColumnChange,
  getColumn,
  getNeighbor,
  getStep,
  isInProgress,
  MAX_STATUSES,
  moveColumn,
  type Column,
  type ColumnId,
} from "@/lib/tasks/board";
import {
  arrangeTasks,
  isArranged,
  limitArrangement,
  NOT_ARRANGED,
  type ArrangeBy,
  type Arrangement,
} from "@/lib/tasks/arrangement";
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

/** See `beside` in `globals.css`. */
const getCrowded = (columns: number) =>
  columns > 3 ? Math.min(columns, 5) : undefined;

/** The tasks in columns. Small screens show one column at a time. */
export function Board({
  tasks: savedTasks,
  lists,
  projects,
  columns: savedColumns,
  list,
  project,
  arrangement: savedArrangement,
  today,
}: {
  tasks: BoardTask[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  /** The list that all of the tasks are in, if it is the board of one. */
  list?: List;
  /** The same for a project. */
  project?: BoardProject;
  /** Of all boards on this device. */
  arrangement: Arrangement;
  today: string;
}) {
  const [allTasks, showChange] = useOptimistic(
    savedTasks,
    applyBoardChange<BoardTask>,
  );
  const [allColumns, showColumnChange] = useOptimistic(
    savedColumns,
    applyColumnChange,
  );
  const [anyArrangement, showArrangement] = useOptimistic(savedArrangement);
  const searchParams = useSearchParams();
  // On the board of a list or project, all tasks are in it.
  const inList = !!list;
  const inProject = !!project;
  const sameForAll = useMemo<ArrangeBy[]>(
    () => [
      ...(inList ? (["list"] as const) : []),
      ...(inProject ? (["project"] as const) : []),
    ],
    [inList, inProject],
  );
  const arrangement = useMemo(
    () => limitArrangement(anyArrangement, sameForAll),
    [anyArrangement, sameForAll],
  );
  const arranged = isArranged(arrangement);
  const choices = useMemo(
    () => ({
      lists: inList ? [] : lists,
      projects: inProject ? [] : projects,
    }),
    [inList, lists, inProject, projects],
  );
  const { firstDay } = useDatePreferences();
  const filter = useMemo(
    () => parseFilter(searchParams, choices),
    [searchParams, choices],
  );
  const tasks = useMemo(
    () =>
      allTasks.filter((task) => matchesFilter(task, filter, today, firstDay)),
    [allTasks, filter, today, firstDay],
  );
  const [, startMove] = useServerChange();
  const sayWaiting = useWaitingNotice();
  const duplicate = useDuplicateTask();
  const { setOpen: setNewTaskOpen } = useNewTask();
  /** Of a filtered board, small screens show the first column that has something. */
  const getFirstColumn = (filter: BoardFilter) => {
    const found = allColumns.find(({ id }) =>
      allTasks.some(
        (task) =>
          getColumn(task) === id &&
          matchesFilter(task, filter, today, firstDay),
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
  // A folded one that only opened for the task that was searched for.
  const [opened, setOpened] = useState<ColumnId>();
  const [drag, setDrag] = useState<{ id: string; place?: Place }>();
  const board = useRef<HTMLDivElement>(null);
  const changeTasks = useChangeTasks({
    today,
    lists,
    projects,
    columns: allColumns,
  });
  const selection = useCardSelection(tasks);
  const { selected, selecting } = selection;
  const { follow, focusCard } = useCardFocus(
    board,
    { tasks, columns: allColumns, shown, selecting },
    setShown,
  );

  // Small screens show the column of a task that was just searched for.
  if (foundId !== lastFoundId) {
    setLastFoundId(foundId);
    const found = tasks.find(({ id }) => id === foundId);
    if (found) {
      setShown(getColumn(found));
      setOpened(getColumn(found));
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
  const columns = useMemo(
    () =>
      allColumns.map((column) => {
        const groups = arrangeTasks(
          shownTasks.filter((task) => getColumn(task) === column.id),
          // The last one done comes first, whatever else there is.
          column.id === "done" ? NOT_ARRANGED : arrangement,
          { lists, projects, today, firstDay },
        );
        return {
          ...column,
          // It counts all of them, which only this board has.
          limit:
            inList || inProject || isFiltering(filter) ? null : column.limit,
          folded: column.folded && column.id !== opened,
          groups,
          tasks: groups.flatMap(({ tasks }) => tasks),
        };
      }),
    [
      allColumns,
      shownTasks,
      arrangement,
      lists,
      projects,
      today,
      firstDay,
      inList,
      inProject,
      filter,
      opened,
    ],
  );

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
      showColumnChange({ id, beforeId });
      const place = moveColumn(allColumns, { id, beforeId }).findIndex(
        (column) => column.id === id,
      );
      setMoved(`Moved "${title}" to ${place + 1} of ${allColumns.length}`);
      await moveStatusAction(id, beforeId);
    });
  }

  function foldColumn(id: ColumnId, folded: boolean) {
    setOpened(undefined);
    follow({ id, on: "column" });
    startMove(async () => {
      showColumnChange({ id, folded });
      await foldColumnAction(id, folded);
    });
  }

  function limitColumn(id: ColumnId, limit: number | null) {
    startMove(async () => {
      showColumnChange({ id, limit });
      await limitColumnAction(id, limit);
    });
  }

  function arrange(next: Arrangement) {
    startMove(async () => {
      showArrangement(next);
      await saveArrangementAction(next);
    });
  }

  function renderColumnMenu(id: ColumnId, className: string, canFold = false) {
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
        onFold={canFold ? () => foldColumn(id, true) : undefined}
        limit={column.limit}
        onLimit={id === "done" ? undefined : (limit) => limitColumn(id, limit)}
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

  /** The bar takes the focus with it, unless a card has it already. */
  function clearSelection() {
    if (!board.current!.contains(document.activeElement)) {
      follow({ id: selected[0].id, on: "card" });
    }
    selection.clear();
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
    follow({ id, on: "menu", next: getNeighbor(ids, id) });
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

  const handleKeyDown = useBoardKeys({
    board,
    columns,
    shown,
    focus: { follow, focusCard },
    selection,
    arranged,
    onShow: setShown,
    onMove: move,
    onMoveSelected: (column) => changeSelected({ column }),
    onDuplicate: (task) => startMove(() => duplicate(task)),
    onSay: setMoved,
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
        const place = findPlace(board.current!, id, pointer, box, {
          showColumn: setShown,
          arranged,
        });
        // There, they are in the order in which they were completed.
        const isFixed = arranged || from === "done";
        return isFixed && place?.column === from ? undefined : place;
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
      getColumn(task) === shown && matchesFilter(task, filter, today, firstDay);
    if (isFiltering(filter) && !allTasks.some(isShown)) {
      setShown(getFirstColumn(filter));
    }
  }

  const showsNotes = inProject && isShowingNotes(searchParams);
  // The board of a project says next to it how many are done altogether.
  const doneBefore =
    project && !isFiltering(filter)
      ? project.counts.done -
        savedTasks.filter(({ completedAt }) => completedAt).length
      : 0;

  return (
    <div
      className="contents"
      data-crowded={getCrowded(columns.filter(({ folded }) => !folded).length)}
    >
      <BoardHead
        list={list}
        project={project}
        tasks={allTasks}
        savedTasks={savedTasks}
        today={today}
        filter={filter}
        onFilter={setFilter}
        choices={choices}
        arrangement={arrangement}
        onArrange={(next) =>
          // What makes no difference here stays as it is on the other boards.
          arrange({
            sort:
              next.sort === arrangement.sort ? anyArrangement.sort : next.sort,
            group:
              next.group === arrangement.group
                ? anyArrangement.group
                : next.group,
          })
        }
        sameForAll={sameForAll}
        showsNotes={showsNotes}
      />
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
          <ColumnPicker columns={columns} shown={shown} onShow={setShown}>
            {renderColumnMenu(shown, "size-9 rounded-lg")}
          </ColumnPicker>
          <div className="flex flex-col gap-2 lg:min-h-0 lg:flex-1 @2xl/board:flex-row @2xl/board:gap-5.5 @2xl/board:overflow-x-auto @2xl/board:overflow-y-hidden">
            {columns.map(({ tasks, groups, ...column }) => {
              const ids = tasks.map(({ id }) => id);
              const isFixed = arranged && column.id !== "done";
              const renderCards = (tasks: BoardTask[]) =>
                tasks.map((task) => {
                  const up = isFixed ? undefined : getStep(ids, task.id, "up");
                  const down = isFixed
                    ? undefined
                    : getStep(ids, task.id, "down");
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
                      onPointerDown={selecting ? undefined : handlePointerDown}
                      dragged={drag?.id === task.id}
                      onMove={(_, dueDate) => changeOne(task, { dueDate })}
                      onRemove={() => {
                        keepFocus(task.id);
                        showChange({ id: task.id, deleted: true });
                      }}
                      board={{
                        selected: selecting
                          ? selection.isSelected(task.id)
                          : undefined,
                        onSelect: (range) =>
                          selection.select(task.id, ids, range),
                        onColumn: (to) => moveFromMenu(task.id, to),
                        onPriority: (priority) => changeOne(task, { priority }),
                        onUp:
                          up &&
                          (() => moveFromMenu(task.id, column.id, up.beforeId)),
                        onDown:
                          down &&
                          (() =>
                            moveFromMenu(task.id, column.id, down.beforeId)),
                      }}
                    />
                  );
                });
              return (
                <BoardColumn
                  key={column.id}
                  column={column}
                  count={tasks.length}
                  limit={column.limit}
                  menu={renderColumnMenu(
                    column.id,
                    "absolute top-0 right-0 @max-2xl/board:hidden",
                    true,
                  )}
                  isShown={column.id === shown}
                  isNew={!knownIds.includes(column.id)}
                  isBoardEmpty={allTasks.length === 0}
                  isFiltered={isFiltering(filter)}
                  isGrouped={groups.some(({ title }) => title !== undefined)}
                  doneBefore={column.id === "done" ? doneBefore : 0}
                  isTarget={drag?.place?.column === column.id}
                  onUnfold={() => foldColumn(column.id, false)}
                  onAppeared={() => setKnownIds((ids) => [...ids, column.id])}
                  onAdd={() => setNewTaskOpen(true)}
                >
                  {groups.map(({ id, title, tasks }) =>
                    title === undefined ? (
                      renderCards(tasks)
                    ) : (
                      <CardGroup key={id} title={title} count={tasks.length}>
                        {renderCards(tasks)}
                      </CardGroup>
                    ),
                  )}
                </BoardColumn>
              );
            })}
            {canAdd && (
              // As narrow as a strip, so that it is not taken for the next column.
              <button
                type="button"
                aria-haspopup="dialog"
                className="-ml-3 flex w-8 shrink-0 items-center gap-2 self-start rounded-lg px-2 text-sm text-muted-foreground transition-colors [writing-mode:vertical-rl] hover:bg-layer hover:text-foreground @max-2xl/board:hidden [&_svg]:size-4"
                onClick={() => openDialog("new", allColumns.at(-1)!)}
              >
                <PlusIcon aria-hidden="true" />
                New status
              </button>
            )}
          </div>
          <Glide
            // With more or fewer columns, all of them have another width.
            key={columns.map(({ folded }) => Number(!!folded)).join("")}
            within={board}
            // The one that is dragged follows the pointer instead.
            selector="[data-glide]:not([data-dragged])"
            on={columns}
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
    </div>
  );
}
