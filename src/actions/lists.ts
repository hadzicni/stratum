"use server";

import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";

import {
  createList,
  deleteList,
  moveList,
  renameList,
  setListIcon,
} from "@/db/tasks/lists";
import { requireUser } from "@/lib/auth/session";
import { isId } from "@/lib/id";
import { findPageIcon } from "@/lib/pages/page-icons";
import type { SaveResult } from "@/lib/save-result";
import { parseListName } from "@/lib/tasks/task-input";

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
export async function deleteListAction(
  id: string,
  /** Whether its board is shown, which is gone then. */
  leave: boolean,
): Promise<void> {
  const user = await requireUser();
  if (!isId(id)) {
    throw new Error("Invalid list ID.");
  }
  await deleteList(user.id, id);
  refresh();
  if (leave) {
    redirect("/board", RedirectType.replace);
  }
}
