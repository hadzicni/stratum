"use server";

import { refresh } from "next/cache";

import {
  changeColumn,
  createStatus,
  moveStatus,
  deleteStatus,
} from "@/db/tasks/statuses";
import { requireUser } from "@/lib/auth/session";
import { isId } from "@/lib/id";
import type { SaveResult } from "@/lib/save-result";
import {
  isColumnId,
  isColumnLimit,
  MAX_STATUSES,
  type ColumnId,
} from "@/lib/tasks/board";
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
  await changeColumn(user.id, column, { title: result.text });
  refresh();
  return {};
}

/** Folds a column into a strip, or opens it again. */
export async function foldColumnAction(
  column: ColumnId,
  folded: boolean,
): Promise<void> {
  const user = await requireUser();
  if (!isColumnId(column) || typeof folded !== "boolean") {
    throw new Error("Invalid column.");
  }
  await changeColumn(user.id, column, { folded });
  refresh();
}

/** Says how many tasks should be in a column at once, or that it does not matter. */
export async function limitColumnAction(
  column: ColumnId,
  limit: number | null,
): Promise<void> {
  const user = await requireUser();
  if (!isColumnId(column) || column === "done" || !isColumnLimit(limit)) {
    throw new Error("Invalid limit.");
  }
  await changeColumn(user.id, column, { limit });
  refresh();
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
