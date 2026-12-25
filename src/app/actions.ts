"use server";

import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";

import {
  createList,
  deleteList,
  moveList,
  renameList,
  setListIcon,
} from "@/db/lists";
import { createStatus, moveStatus, renameColumn } from "@/db/statuses";
import {
  changeTasks,
  completeTask,
  createTask,
  deleteStatus,
  deleteTasks,
  duplicateTask,
  placeTask,
  reopenTask,
  restoreTask,
  restoreTasks,
  setStepDone,
  updateTask,
} from "@/db/tasks";
import { deleteTaskForever } from "@/db/trash";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { findPageIcon } from "@/lib/pages/page-icons";
import {
  isColumnId,
  MAX_STATUSES,
  parseBoardMove,
  type BoardMove,
  type ColumnId,
} from "@/lib/tasks/board";
import {
  parseTaskIds,
  parseTasksChange,
  parseTaskStates,
  type TasksChange,
  type TaskState,
} from "@/lib/tasks/task-changes";
import {
  isId,
  parseListName,
  parseStatusTitle,
  parseTask,
  type TaskInput,
} from "@/lib/tasks/task-input";

export type SaveResult = { error?: string };

/** Creates a task and returns its ID. */
export async function addTaskAction(
  input: TaskInput,
): Promise<SaveResult & { id?: string }> {
  const user = await requireUser();
  const result = parseTask(input);
  if ("error" in result) {
    return result;
  }
  const { id } = await createTask(user.id, result);
  refresh();
  return { id };
}

export async function updateTaskAction(
  id: string,
  input: TaskInput,
): Promise<SaveResult> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid task ID.");
  }
  const result = parseTask(input);
  if ("error" in result) {
    return result;
  }
  if (!(await updateTask(user.id, id, result))) {
    return { error: "These tasks would wait for each other in a circle." };
  }
  refresh();
  return {};
}

export async function setStepDoneAction(
  id: string,
  stepId: string,
  done: boolean,
): Promise<void> {
  const user = await requireUser();
  if (!isId(id) || !isId(stepId) || typeof done !== "boolean") {
    throw new Error("Invalid step.");
  }
  await setStepDone(user.id, id, stepId, done);
  refresh();
}

/** Changes several tasks at once and returns how they were, for undoing it. */
export async function changeTasksAction(
  ids: string[],
  change: TasksChange,
): Promise<{ before: TaskState[]; waitingIds: string[] }> {
  const user = await requireUser();
  const taskIds = parseTaskIds(ids);
  const result = parseTasksChange(change);
  if (!taskIds || !result) {
    throw new Error("Invalid change of tasks.");
  }
  const { today } = await getToday();
  const changed = await changeTasks(user.id, taskIds, result, today);
  refresh();
  return changed;
}

export async function restoreTasksAction(states: TaskState[]): Promise<void> {
  const user = await requireUser();
  const result = parseTaskStates(states);
  if (!result) {
    throw new Error("Invalid tasks to restore.");
  }
  const { today } = await getToday();
  await restoreTasks(user.id, result, today);
  refresh();
}

/** Moves a task on the board. "Done" completes it and has no order. */
/** Moves a task, and returns what it still waits for if it got done. */
export async function moveOnBoardAction(move: BoardMove): Promise<string[]> {
  const user = await requireUser();
  const result = parseBoardMove(move);
  if (!result) {
    throw new Error("Invalid move.");
  }
  const { id, column, beforeId } = result;
  let blockers: string[] = [];
  if (column === "done") {
    const { today } = await getToday();
    blockers = await completeTask(user.id, id, today);
  } else {
    await placeTask(user.id, { id, column, beforeId });
  }
  refresh();
  return blockers;
}

/** Completes or reopens a task, and returns what it still waits for if it got done. */
export async function setTaskCompletedAction(
  id: string,
  completed: boolean,
): Promise<string[]> {
  const user = await requireUser();
  if (!isId(id) || typeof completed !== "boolean") {
    throw new Error("Invalid task update.");
  }
  let blockers: string[] = [];
  if (completed) {
    const { today } = await getToday();
    blockers = await completeTask(user.id, id, today);
  } else {
    await reopenTask(user.id, id);
  }
  refresh();
  return blockers;
}

/** Adds a copy of a task and returns its ID. */
export async function duplicateTaskAction(
  id: string,
): Promise<string | undefined> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid task ID.");
  }
  const { today } = await getToday();
  const copyId = await duplicateTask(user.id, id, today);
  refresh();
  return copyId;
}

export async function deleteTaskAction(id: string): Promise<void> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid task ID.");
  }
  await deleteTasks(user.id, [id]);
  refresh();
}

export async function restoreTaskAction(id: string): Promise<void> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid task ID.");
  }
  await restoreTask(user.id, id);
  refresh();
}

export async function deleteTaskForeverAction(id: string): Promise<void> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid task ID.");
  }
  await deleteTaskForever(user.id, id);
  refresh();
}

/** Creates a status before another one or "Done", and returns its ID. */
export async function addStatusAction(
  title: string,
  beforeId: string | null,
): Promise<SaveResult & { id?: string }> {
  const user = await requireUser();
  if (beforeId !== null && !isId(beforeId)) {
    throw new Error("Invalid status ID.");
  }
  const result = parseStatusTitle(title);
  if ("error" in result) {
    return result;
  }
  const id = await createStatus(user.id, result.text, beforeId);
  refresh();
  return id
    ? { id }
    : { error: `The board has room for ${MAX_STATUSES + 2} columns.` };
}

export async function renameColumnAction(
  column: ColumnId,
  title: string,
): Promise<SaveResult> {
  const user = await requireUser();
  if (!isColumnId(column)) {
    throw new Error("Invalid column.");
  }
  const result = parseStatusTitle(title);
  if ("error" in result) {
    return result;
  }
  await renameColumn(user.id, column, result.text);
  refresh();
  return {};
}

export async function moveStatusAction(
  id: string,
  beforeId: string | null,
): Promise<void> {
  const user = await requireUser();
  if (!isId(id) || (beforeId !== null && !isId(beforeId))) {
    throw new Error("Invalid status ID.");
  }
  await moveStatus(user.id, id, beforeId);
  refresh();
}

/** Deletes a status and leaves its tasks to do. */
export async function deleteStatusAction(id: string): Promise<void> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid status ID.");
  }
  await deleteStatus(user.id, id);
  refresh();
}

/** Creates a list and returns its ID. */
export async function addListAction(
  name: string,
): Promise<SaveResult & { id?: string }> {
  const user = await requireUser();
  const result = parseListName(name);
  if ("error" in result) {
    return result;
  }
  const id = await createList(user.id, result.text);
  refresh();
  return { id };
}

export async function renameListAction(
  id: string,
  name: string,
): Promise<SaveResult> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid list ID.");
  }
  const result = parseListName(name);
  if ("error" in result) {
    return result;
  }
  await renameList(user.id, id, result.text);
  refresh();
  return {};
}

export async function setListIconAction(
  id: string,
  icon: string | null,
): Promise<void> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid list ID.");
  }
  if (icon !== null && !findPageIcon(icon)) {
    throw new Error("Invalid icon.");
  }
  await setListIcon(user.id, id, icon);
  refresh();
}

/** Puts a list before another one, or at the end. */
export async function moveListAction(
  id: string,
  beforeId: string | null,
): Promise<void> {
  const user = await requireUser();
  if (!isId(id) || (beforeId !== null && !isId(beforeId))) {
    throw new Error("Invalid list ID.");
  }
  await moveList(user.id, id, beforeId);
  refresh();
}

/** Deletes a list, keeps its tasks and leaves the page of the list. */
export async function deleteListAction(id: string): Promise<void> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid list ID.");
  }
  await deleteList(user.id, id);
  refresh();
  redirect("/board", RedirectType.replace);
}
