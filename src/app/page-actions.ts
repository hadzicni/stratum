"use server";

import { refresh } from "next/cache";

import { duplicatePage } from "@/db/page-copies";
import { createPageTask } from "@/db/page-tasks";
import {
  createPage,
  deletePageForever,
  movePage,
  renamePage,
  restorePage,
  savePageContent,
  setPageFavorite,
  setPageIcon,
  trashPage,
  type RenameResult,
  type SaveResult,
} from "@/db/pages";
import type { Task } from "@/db/schema";
import { parsePageContent } from "@/lib/editor/content";
import { parseEmoji, parsePageTitle } from "@/lib/page-input";
import { getToday } from "@/lib/request-date";
import { getUser, requireUser } from "@/lib/session";
import { isId, parseTask, type TaskInput } from "@/lib/task-input";

function requireId(id: unknown): asserts id is string {
  if (!isId(id)) {
    throw new Error("Invalid page ID.");
  }
}

function requireOptionalId(id: unknown): asserts id is string | null {
  if (id !== null) {
    requireId(id);
  }
}

/** Creates an empty page. Returns no ID if the page around it is gone. */
export async function createPageAction(
  parentId: string | null,
  title = "",
): Promise<{ id: string | null }> {
  const user = await requireUser();
  requireOptionalId(parentId);
  const result = parsePageTitle(title);
  if ("error" in result) {
    throw new Error("Invalid page title.");
  }
  const id = await createPage(user.id, { parentId, title: result.text });
  refresh();
  return { id };
}

/** Copies a page with everything in it. Returns no ID if the page is gone. */
export async function duplicatePageAction(
  id: string,
): Promise<{ id: string | null }> {
  const user = await requireUser();
  requireId(id);
  const { today } = await getToday();
  const copyId = await duplicatePage(user.id, id, today);
  refresh();
  return { id: copyId };
}

/** Renames a page, if it still has the expected title or none is given. */
export async function renamePageAction(
  id: string,
  title: string,
  expected?: string,
): Promise<RenameResult | { status: "invalid"; error: string }> {
  const user = await requireUser();
  requireId(id);
  if (expected !== undefined && typeof expected !== "string") {
    throw new Error("Invalid page title.");
  }
  const result = parsePageTitle(title);
  if ("error" in result) {
    return { status: "invalid", error: result.error };
  }
  const renamed = await renamePage(user.id, id, result.text, expected);
  refresh();
  return renamed;
}

/**
 * Saves the content of a page, given as JSON. It does not redirect to the login,
 * so that a user who was signed out keeps what is not saved yet.
 */
export async function savePageContentAction(
  id: string,
  baseRevision: number,
  json: string,
): Promise<
  SaveResult | { status: "signed-out" } | { status: "invalid"; error: string }
> {
  const user = await getUser();
  if (!user) {
    return { status: "signed-out" };
  }
  requireId(id);
  if (!Number.isInteger(baseRevision)) {
    throw new Error("Invalid page revision.");
  }
  const result = parsePageContent(json);
  if ("error" in result) {
    return { status: "invalid", error: result.error };
  }
  const saved = await savePageContent(user.id, id, { baseRevision, ...result });
  if (saved.status === "saved" && saved.tasksChanged) {
    refresh();
  }
  return saved;
}

/** Creates the task of a new block in a page. */
export async function addPageTaskAction(
  pageId: string,
  blockId: string,
  input: TaskInput,
): Promise<{ task: Task } | { error: string }> {
  const user = await requireUser();
  requireId(pageId);
  requireId(blockId);
  const result = parseTask(input);
  if ("error" in result) {
    return result;
  }
  const task = await createPageTask(user.id, { pageId, blockId }, result);
  refresh();
  return task ? { task } : { error: "This page was deleted." };
}

/** Sets the emoji of a page, or removes it. */
export async function setPageIconAction(
  id: string,
  icon: string | null,
): Promise<{ error?: string }> {
  const user = await requireUser();
  requireId(id);
  const emoji = icon === null ? null : parseEmoji(icon);
  if (icon !== null && !emoji) {
    return { error: "Enter a single emoji." };
  }
  await setPageIcon(user.id, id, emoji);
  refresh();
  return {};
}

export async function setPageFavoriteAction(
  id: string,
  favorite: boolean,
): Promise<void> {
  const user = await requireUser();
  requireId(id);
  if (typeof favorite !== "boolean") {
    throw new Error("Invalid page update.");
  }
  await setPageFavorite(user.id, id, favorite);
  refresh();
}

/** Moves a page before another one, or to the end if none is given. */
export async function movePageAction(
  id: string,
  parentId: string | null,
  beforeId: string | null,
): Promise<{ moved: boolean }> {
  const user = await requireUser();
  requireId(id);
  requireOptionalId(parentId);
  requireOptionalId(beforeId);
  const moved = await movePage(user.id, id, { parentId, beforeId });
  refresh();
  return { moved };
}

export async function trashPageAction(id: string): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await trashPage(user.id, id);
  refresh();
}

export async function restorePageAction(id: string): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await restorePage(user.id, id);
  refresh();
}

export async function deletePageForeverAction(id: string): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await deletePageForever(user.id, id);
  refresh();
}
