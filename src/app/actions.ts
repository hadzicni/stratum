"use server";

import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";

import { createList, deleteList, renameList } from "@/db/lists";
import {
  changeTasks,
  completeTask,
  createTask,
  deleteTasks,
  duplicateTask,
  moveTasks,
  placeTask,
  reopenTask,
  restoreTask,
  restoreTasks,
  setStepDone,
  updateTask,
} from "@/db/tasks";
import { parseBoardMove, type BoardMove } from "@/lib/board";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import {
  parseTaskIds,
  parseTasksChange,
  parseTaskStates,
  type TasksChange,
  type TaskState,
} from "@/lib/task-changes";
import {
  isId,
  parseListName,
  parseTask,
  parseTaskMoves,
  type TaskInput,
  type TaskMove,
} from "@/lib/task-input";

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
  await updateTask(user.id, id, result);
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

export async function moveTasksAction(moves: TaskMove[]): Promise<void> {
  const user = await requireUser();
  const result = parseTaskMoves(moves);
  if (!result) {
    throw new Error("Invalid task moves.");
  }
  await moveTasks(user.id, result);
  refresh();
}

/** Changes several tasks at once and returns how they were, for undoing it. */
export async function changeTasksAction(
  ids: string[],
  change: TasksChange,
): Promise<TaskState[]> {
  const user = await requireUser();
  const taskIds = parseTaskIds(ids);
  const result = parseTasksChange(change);
  if (!taskIds || !result) {
    throw new Error("Invalid change of tasks.");
  }
  const { today } = await getToday();
  const before = await changeTasks(user.id, taskIds, result, today);
  refresh();
  return before;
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
export async function moveOnBoardAction(move: BoardMove): Promise<void> {
  const user = await requireUser();
  const result = parseBoardMove(move);
  if (!result) {
    throw new Error("Invalid move.");
  }
  const { id, column, beforeId } = result;
  if (column === "done") {
    const { today } = await getToday();
    await completeTask(user.id, id, today);
  } else {
    await placeTask(user.id, { id, column, beforeId });
  }
  refresh();
}

export async function setTaskCompletedAction(
  id: string,
  completed: boolean,
): Promise<void> {
  const user = await requireUser();
  if (!isId(id) || typeof completed !== "boolean") {
    throw new Error("Invalid task update.");
  }
  if (completed) {
    const { today } = await getToday();
    await completeTask(user.id, id, today);
  } else {
    await reopenTask(user.id, id);
  }
  refresh();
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
