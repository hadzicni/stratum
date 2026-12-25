"use server";

import { refresh } from "next/cache";

import { createStatus, moveStatus, renameColumn } from "@/db/statuses";
import { deleteStatus } from "@/db/tasks";
import { requireUser } from "@/lib/auth/session";
import { isId } from "@/lib/id";
import type { SaveResult } from "@/lib/save-result";
import { isColumnId, MAX_STATUSES, type ColumnId } from "@/lib/tasks/board";
import { parseStatusTitle } from "@/lib/tasks/task-input";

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
