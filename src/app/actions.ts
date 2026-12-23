"use server";

import { refresh } from "next/cache";

import {
  createTask,
  deleteTask,
  setTaskCompleted,
  updateTask,
} from "@/db/tasks";
import { requireUser } from "@/lib/session";
import { isTaskId, parseTask } from "@/lib/task-input";

export type SaveTaskResult = { error?: string };

export async function addTaskAction(input: {
  title: string;
  dueDate: string;
}): Promise<SaveTaskResult> {
  const user = await requireUser();
  const result = parseTask(input);
  if ("error" in result) {
    return result;
  }
  await createTask(user.id, result.title, result.dueDate);
  refresh();
  return {};
}

export async function updateTaskAction(
  id: string,
  input: { title: string; dueDate: string },
): Promise<SaveTaskResult> {
  const user = await requireUser();
  if (!isTaskId(id)) {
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

export async function setTaskCompletedAction(
  id: string,
  completed: boolean,
): Promise<void> {
  const user = await requireUser();
  if (!isTaskId(id) || typeof completed !== "boolean") {
    throw new Error("Invalid task update.");
  }
  await setTaskCompleted(user.id, id, completed);
  refresh();
}

export async function deleteTaskAction(id: string): Promise<void> {
  const user = await requireUser();
  if (!isTaskId(id)) {
    throw new Error("Invalid task ID.");
  }
  await deleteTask(user.id, id);
  refresh();
}
