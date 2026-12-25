import type { Task } from "@/db/schema";
import {
  formatDueDate,
  isDueTime,
  isTomorrow,
  parseDueDate,
} from "@/lib/dates/due-date";
import { isColumnId, type Column, type ColumnId } from "@/lib/tasks/board";
import {
  getPriorityLabel,
  isPriority,
  NO_PRIORITY,
  type Priority,
} from "@/lib/tasks/priority";
import { isId } from "@/lib/tasks/task-input";

/** What can be changed in several tasks at once. */
export type TasksChange =
  | { column: ColumnId }
  | { dueDate: string | null }
  | { listId: string | null }
  | { projectId: string | null }
  | { priority: Priority }
  | { deleted: true };

/** What such a change touches in a task, to put it back. */
export type TaskState = Pick<
  Task,
  | "id"
  | "statusId"
  | "position"
  | "completedAt"
  | "dueDate"
  | "dueTime"
  | "repeatStart"
  | "listId"
  | "projectId"
  | "priority"
>;

const MAX_TASKS = 1000;

export function parseTaskIds(input: unknown): string[] | null {
  return Array.isArray(input) && input.length <= MAX_TASKS && input.every(isId)
    ? input
    : null;
}

const isDate = (value: unknown) =>
  value === null || (typeof value === "string" && parseDueDate(value) !== null);

const isIdOrNull = (value: unknown) => value === null || isId(value);

/** Validates a change sent by a client. */
export function parseTasksChange(input: unknown): TasksChange | null {
  const { column, dueDate, listId, projectId, priority, deleted } =
    Object(input);
  if (isColumnId(column)) {
    return { column };
  }
  if (isDate(dueDate)) {
    return { dueDate };
  }
  if (isIdOrNull(listId)) {
    return { listId };
  }
  if (isIdOrNull(projectId)) {
    return { projectId };
  }
  if (isPriority(priority)) {
    return { priority };
  }
  return deleted === true ? { deleted } : null;
}

/** Validates what a client wants to put back. */
export function parseTaskStates(input: unknown): TaskState[] | null {
  if (!Array.isArray(input) || input.length > MAX_TASKS) {
    return null;
  }
  const states: TaskState[] = [];
  for (const state of input) {
    const {
      id,
      statusId,
      position,
      completedAt,
      dueDate,
      dueTime,
      repeatStart,
      listId,
      projectId,
      priority,
    } = Object(state);
    if (
      !isId(id) ||
      !isIdOrNull(statusId) ||
      !Number.isInteger(position) ||
      Math.abs(position) > 1_000_000 ||
      !(
        completedAt === null ||
        (completedAt instanceof Date && !Number.isNaN(completedAt.getTime()))
      ) ||
      !isDate(dueDate) ||
      !(dueTime === null || isDueTime(dueTime)) ||
      !isDate(repeatStart) ||
      !isIdOrNull(listId) ||
      !isIdOrNull(projectId) ||
      !isPriority(priority)
    ) {
      return null;
    }
    states.push({
      id,
      statusId,
      position,
      completedAt,
      dueDate,
      dueTime,
      repeatStart,
      listId,
      projectId,
      priority,
    });
  }
  return states;
}

/** Says what was done, such as `Moved 3 tasks to tomorrow`. */
export function describeChange(
  /** The titles of the tasks that did change. */
  titles: string[],
  change: TasksChange,
  {
    today,
    lists,
    projects,
    columns,
  }: {
    today: string;
    lists: { id: string; name: string }[];
    projects: { id: string; name: string }[];
    columns: Column[];
  },
): string {
  if (titles.length === 0) {
    return "Nothing to change";
  }
  const tasks =
    titles.length === 1 ? `"${titles[0]}"` : `${titles.length} tasks`;
  if ("deleted" in change) {
    return `Deleted ${tasks}`;
  }
  if ("column" in change) {
    const column = columns.find(({ id }) => id === change.column);
    return column ? `Moved ${tasks} to "${column.title}"` : `Moved ${tasks}`;
  }
  if ("listId" in change) {
    const list = lists.find(({ id }) => id === change.listId);
    return list
      ? `Moved ${tasks} to ${list.name}`
      : `Removed the list of ${tasks}`;
  }
  if ("projectId" in change) {
    const project = projects.find(({ id }) => id === change.projectId);
    return project
      ? `Moved ${tasks} to ${project.name}`
      : `Removed the project of ${tasks}`;
  }
  if ("priority" in change) {
    return change.priority === NO_PRIORITY
      ? `Removed the priority of ${tasks}`
      : `Gave ${tasks} a ${getPriorityLabel(change.priority).toLowerCase()}`;
  }
  const { dueDate } = change;
  if (!dueDate) {
    return `Removed the date of ${tasks}`;
  }
  const day =
    dueDate === today
      ? "today"
      : isTomorrow(dueDate, today)
        ? "tomorrow"
        : formatDueDate(dueDate, today);
  return `Moved ${tasks} to ${day}`;
}
