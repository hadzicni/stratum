"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";

import { createTask, deleteTask, setTaskCompleted } from "@/db/tasks";
import { requireUser } from "@/lib/session";
import { isTaskId, parseTitle } from "@/lib/task-input";
import { resolveTimeZone, TIME_ZONE_COOKIE, toDateString } from "@/lib/today";

export type AddTaskState = { error?: string; title?: string };

export async function addTaskAction(
  _state: AddTaskState,
  formData: FormData,
): Promise<AddTaskState> {
  const user = await requireUser();
  const value = formData.get("title");
  const result = parseTitle(value);
  if ("error" in result) {
    return {
      error: result.error,
      title: typeof value === "string" ? value : "",
    };
  }
  const cookieStore = await cookies();
  const timeZone = resolveTimeZone(cookieStore.get(TIME_ZONE_COOKIE)?.value);
  await createTask(user.id, result.title, toDateString(new Date(), timeZone));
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
