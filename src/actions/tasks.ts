"use server";

import { refresh } from "next/cache";

import { changeTasks, restoreTasks } from "@/db/tasks/task-changes";
import {
  completeTask,
  createTask,
  deleteTasks,
  duplicateTask,
  placeTask,
  reopenTask,
  restoreTask,
  setStepDone,
  updateTask,
  type TaskUpdate,
} from "@/db/tasks/tasks";
import { deleteTaskForever } from "@/db/trash";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { isId } from "@/lib/id";
import type { SaveResult } from "@/lib/save-result";
import { parseBoardMove, type BoardMove } from "@/lib/tasks/board";
import {
  parseTaskIds,
  parseTasksChange,
  parseTaskStates,
  type TasksChange,
  type TaskState,
} from "@/lib/tasks/task-changes";
import { parseTask, type TaskInput } from "@/lib/tasks/task-input";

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

/**
 * Changes only the given fields of a task. `before` is how these were when the user started,
 * so that nothing is overwritten unnoticed.
 */
export async function updateTaskAction(
  id: string,
  changes: Partial<TaskInput>,
  before: Partial<TaskInput>,
): Promise<TaskUpdate> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid task ID.");
  }
  const result = await updateTask(user.id, id, Object(changes), Object(before));
  refresh();
  return result;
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

/**
 * Moves a task on the board, and returns what it still waits for if it got done. "Done" has
 * no order.
 */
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
