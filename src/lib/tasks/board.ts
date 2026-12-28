import { isId } from "@/lib/id";
import type { TasksChange } from "@/lib/tasks/task-changes";

/** "todo", "done" or the ID of a status. */
export type ColumnId = string;

export type Column = {
  id: ColumnId;
  title: string;
  /** How many tasks should be in it at once. More are still possible. */
  limit?: number | null;
  /** Whether it is only a strip. */
  folded?: boolean;
};

export const MAX_COLUMN_LIMIT = 99;

/** "Done" has no limit, since it only goes back a few days. */
export const isColumnLimit = (value: unknown): value is number | null =>
  value === null ||
  (Number.isInteger(value) &&
    Number(value) >= 1 &&
    Number(value) <= MAX_COLUMN_LIMIT);

/** How many statuses fit between "To do" and "Done", so that a key moves to each. */
export const MAX_STATUSES = 6;

/** The columns of the board, from left to right. The ends are always there. */
export const getColumns = (
  statuses: Column[],
  {
    todo,
    done,
  }: Partial<
    Record<
      "todo" | "done",
      Omit<Column, "id" | "title"> & { title: string | null }
    >
  > = {},
): Column[] => [
  { ...todo, id: "todo", title: todo?.title ?? "To do" },
  ...statuses,
  { ...done, id: "done", title: done?.title ?? "Done" },
];

/** Whether a task in this column has been started and is not done yet. */
export const isInProgress = (column: ColumnId) =>
  column !== "todo" && column !== "done";

/**
 * Where to put a new status, to have it next to a column: before the one after it, or
 * before "Done".
 */
export function getPlaceAfter(columns: Column[], id: ColumnId): string | null {
  const next = columns[columns.findIndex((column) => column.id === id) + 1];
  return next && isInProgress(next.id) ? next.id : null;
}

/** Puts a status before another one, or before "Done". */
export function moveColumn(
  columns: Column[],
  { id, beforeId }: { id: string; beforeId: string | null },
): Column[] {
  const ids = columns.map(({ id }) => id).filter(isInProgress);
  if (!ids.includes(id)) {
    return columns;
  }
  const byId = new Map(columns.map((column) => [column.id, column]));
  return ["todo", ...insertBefore(ids, id, beforeId), "done"].map((id) =>
    byId.get(id)!,
  );
}

/** What the board shows of its columns before the server has answered. */
export type ColumnChange =
  | { id: string; beforeId: string | null }
  | ({ id: ColumnId } & Partial<Pick<Column, "limit" | "folded">>);

export const applyColumnChange = (
  columns: Column[],
  change: ColumnChange,
): Column[] =>
  "beforeId" in change
    ? moveColumn(columns, change)
    : columns.map((column) =>
        column.id === change.id ? { ...column, ...change } : column,
      );

/** How many days "Done" goes back, including today. */
export const DONE_DAYS = 7;

/**
 * Where to put a task: before another one, at the end of the column if that is
 * null, or at the top if it is missing.
 */
export type BoardMove = {
  id: string;
  column: ColumnId;
  beforeId?: string | null;
};

type BoardTask = {
  id: string;
  statusId: string | null;
  completedAt: Date | null;
};

export function getColumn({
  statusId,
  completedAt,
}: Pick<BoardTask, "statusId" | "completedAt">): ColumnId {
  return completedAt ? "done" : (statusId ?? "todo");
}

export const isColumnId = (value: unknown): value is ColumnId =>
  value === "todo" || value === "done" || isId(value);

/** Validates a move sent by a client. */
export function parseBoardMove(input: unknown): BoardMove | null {
  const { id, column, beforeId } = Object(input);
  return isId(id) && isColumnId(column) && (beforeId == null || isId(beforeId))
    ? { id, column, beforeId }
    : null;
}

/** Counts what a day is about: open tasks due then and before, and those done. */
export function countDue(
  tasks: (BoardTask & { dueDate: string | null; completedOn: string | null })[],
  today: string,
) {
  const open = tasks.filter(({ completedAt }) => !completedAt);
  return {
    due: open.filter(({ dueDate }) => dueDate === today).length,
    overdue: open.filter(({ dueDate }) => dueDate && dueDate < today).length,
    done: tasks.filter(({ completedOn }) => completedOn === today).length,
  };
}

/** Whether something got done today and nothing is left for it. */
export const isDayFinished = ({
  due,
  overdue,
  done,
}: ReturnType<typeof countDue>): boolean => done > 0 && due + overdue === 0;

/** Puts an ID in its place, or at the end if the other one is not there. */
export function insertBefore(
  ids: string[],
  id: string,
  beforeId: string | null | undefined,
): string[] {
  const order = ids.filter((other) => other !== id);
  const index =
    beforeId === undefined ? 0 : beforeId ? order.indexOf(beforeId) : -1;
  order.splice(index === -1 ? order.length : index, 0, id);
  return order;
}

/** Puts one of the items before another one, or at the end. */
export function moveBefore<Item extends { id: string }>(
  items: Item[],
  id: string,
  beforeId: string | null,
): Item[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return insertBefore([...byId.keys()], id, beforeId).flatMap(
    (id) => byId.get(id) ?? [],
  );
}

/** What the board shows before the server has answered. */
export type BoardChange =
  | (BoardMove & { today: string })
  | { id: string; deleted: true }
  | { ids: string[]; change: TasksChange; today: string };

/** Moves or deletes a task. The last one done comes first. */
export function applyBoardChange<
  T extends BoardTask & {
    completedOn: string | null;
    dueDate: string | null;
    listId: string | null;
    repeat: string | null;
  },
>(tasks: T[], change: BoardChange): T[] {
  if ("ids" in change) {
    return changeMany(tasks, change);
  }
  if ("deleted" in change) {
    return tasks.filter(({ id }) => id !== change.id);
  }
  const { id, column, beforeId, today } = change;
  const task = tasks.find((task) => task.id === id);
  if (!task) {
    return tasks;
  }
  const done = column === "done";
  const moved = {
    ...task,
    statusId: done ? task.statusId : column === "todo" ? null : column,
    completedAt: done ? (task.completedAt ?? new Date()) : null,
    completedOn: done ? (task.completedOn ?? today) : null,
  };
  if (done) {
    return [moved, ...tasks.filter((task) => task.id !== id)];
  }
  const byId = new Map(tasks.map((task) => [task.id, task]));
  byId.set(id, moved);
  return insertBefore(
    tasks.map((task) => task.id),
    id,
    beforeId,
  ).map((id) => byId.get(id)!);
}

function changeMany<T extends Parameters<typeof applyBoardChange>[0][number]>(
  tasks: T[],
  { ids, change, today }: { ids: string[]; change: TasksChange; today: string },
): T[] {
  const isMeant = ({ id }: T) => ids.includes(id);
  if ("deleted" in change) {
    return tasks.filter((task) => !isMeant(task));
  }
  if ("listId" in change || "projectId" in change || "priority" in change) {
    return tasks.map((task) => (isMeant(task) ? { ...task, ...change } : task));
  }
  if ("dueDate" in change) {
    return tasks.map((task) =>
      isMeant(task) && !task.completedAt && (change.dueDate || !task.repeat)
        ? { ...task, ...change }
        : task,
    );
  }
  const { column } = change;
  return (
    tasks
      .filter((task) => isMeant(task) && getColumn(task) !== column)
      // Each one goes to the top, so the first is the last to go.
      .reverse()
      .reduce(
        (all, { id }) => applyBoardChange(all, { id, column, today }),
        tasks,
      )
  );
}

/** The IDs from one to the other, in either direction. */
export function getRange(ids: string[], from: string, to: string): string[] {
  const [start, end] = [ids.indexOf(from), ids.indexOf(to)].sort(
    (a, b) => a - b,
  );
  return start === -1 ? [to] : ids.slice(start, end + 1);
}

/** The task that takes the place of another one: the next, or else the last. */
export function getNeighbor(ids: string[], id: string): string | undefined {
  const index = ids.indexOf(id);
  return index === -1 ? undefined : (ids[index + 1] ?? ids[index - 1]);
}

/**
 * The card that an arrow key leads to. To the side, it is the one at the same height
 * in the next column that has any, given by where the middle of each card is.
 */
export function getNextCard(
  columns: { id: string; middle: number }[][],
  id: string,
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight",
): string | undefined {
  const at = columns.findIndex((cards) => cards.some((card) => card.id === id));
  if (at === -1) {
    return undefined;
  }
  const index = columns[at].findIndex((card) => card.id === id);
  if (key === "ArrowUp" || key === "ArrowDown") {
    return columns[at][index + (key === "ArrowUp" ? -1 : 1)]?.id;
  }
  const others =
    key === "ArrowLeft"
      ? columns.slice(0, at).reverse()
      : columns.slice(at + 1);
  const { middle } = columns[at][index];
  const way = (card: { middle: number }) => Math.abs(card.middle - middle);
  return others
    .find((cards) => cards.length > 0)
    ?.reduce((nearest, card) => (way(card) < way(nearest) ? card : nearest)).id;
}

/** The neighbor to swap with, or undefined at the end of the column. */
export function getStep(
  ids: string[],
  id: string,
  direction: "up" | "down",
): { beforeId: string | null } | undefined {
  const index = ids.indexOf(id);
  if (direction === "up") {
    return index > 0 ? { beforeId: ids[index - 1] } : undefined;
  }
  return index !== -1 && index < ids.length - 1
    ? { beforeId: ids[index + 2] ?? null }
    : undefined;
}
