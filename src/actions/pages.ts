"use server";

import { refresh } from "next/cache";

import { undoImport } from "@/db/files/import";
import { openDayNote } from "@/db/pages/day-notes";
import { duplicatePage } from "@/db/pages/page-copies";
import { createPageTask } from "@/db/pages/page-tasks";
import {
  restoreVersion,
  savePageContent,
  type SaveResult,
} from "@/db/pages/page-text";
import {
  deletePageForever,
  restorePage,
  trashPage,
} from "@/db/pages/page-trash";
import { movePage } from "@/db/pages/page-tree";
import {
  createPage,
  renamePage,
  setPageCover,
  setPageFavorite,
  setPageIcon,
  type RenameResult,
} from "@/db/pages/pages";
import {
  applyTemplate,
  getTemplate,
  listTemplates,
  saveTemplate,
  setTemplateDeleted,
  type SavedTemplate,
} from "@/db/pages/templates";
import type { Task } from "@/db/schema";
import { emptyTrash } from "@/db/trash";
import { getUser, requireUser } from "@/lib/auth/session";
import { parseDueDate } from "@/lib/dates/due-date";
import { getToday } from "@/lib/dates/request-date";
import { parsePageContent } from "@/lib/editor/content";
import { isId } from "@/lib/id";
import { parseImportedIds, type ImportedIds } from "@/lib/markdown/new-import";
import { findPageIcon } from "@/lib/pages/page-icons";
import { parsePageTitle } from "@/lib/pages/page-input";
import { BUILT_IN_TEMPLATES, type Template } from "@/lib/pages/templates";
import { parseTask, type TaskInput } from "@/lib/tasks/task-input";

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

/** Creates an empty folder. Returns no ID if the page or folder around it is gone. */
export async function createFolderAction(
  parentId: string | null,
  title: string,
): Promise<{ id?: string; error?: string }> {
  const user = await requireUser();
  requireOptionalId(parentId);
  const result = parsePageTitle(title);
  if ("error" in result) {
    return { error: result.error };
  }
  if (!result.text) {
    return { error: "Enter a name." };
  }
  const id = await createPage(user.id, {
    parentId,
    title: result.text,
    isFolder: true,
  });
  refresh();
  return id ? { id } : { error: "What is around it was deleted." };
}

/** Returns the page of a day, which is created if there is none. */
export async function openDayNoteAction(
  day: string,
): Promise<{ id: string; created: boolean }> {
  const user = await requireUser();
  const date = parseDueDate(day);
  if (!date) {
    throw new Error("Invalid date.");
  }
  const note = await openDayNote(user.id, date);
  if (note.created) {
    refresh();
  }
  return note;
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

/**
 * Gives a page the text of an earlier version. Returns the ID of the version with the text
 * from before, or null if there is nothing to restore anymore.
 */
export async function restoreVersionAction(
  pageId: string,
  versionId: string,
): Promise<{ keptId: string | null }> {
  const user = await requireUser();
  requireId(pageId);
  requireId(versionId);
  const keptId = await restoreVersion(user.id, pageId, versionId);
  refresh();
  return { keptId };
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

/** Sets the icon of a page, or removes it. */
export async function setPageCoverAction(
  id: string,
  coverId: string | null,
): Promise<void> {
  const user = await requireUser();
  requireId(id);
  if (coverId !== null && !isId(coverId)) {
    throw new Error("Invalid cover.");
  }
  await setPageCover(user.id, id, coverId);
  refresh();
}

export async function setPageIconAction(
  id: string,
  icon: string | null,
): Promise<void> {
  const user = await requireUser();
  requireId(id);
  if (icon !== null && !findPageIcon(icon)) {
    throw new Error("Invalid icon.");
  }
  await setPageIcon(user.id, id, icon);
  refresh();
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

/** Moves the pages and tasks of an import to the trash, and removes what was around them. */
export async function undoImportAction(imported: ImportedIds): Promise<void> {
  const user = await requireUser();
  const ids = parseImportedIds(imported);
  if (!ids) {
    throw new Error("Invalid IDs.");
  }
  await undoImport(user.id, ids);
  refresh();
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

/** Deletes all pages and tasks in the trash for good. */
export async function emptyTrashAction(): Promise<void> {
  const user = await requireUser();
  await emptyTrash(user.id);
  refresh();
}

const PREVIEW_BLOCKS = 12;

/** Lists the templates of the user with the start of their text. */
export async function listTemplatesAction(): Promise<Template[]> {
  const user = await requireUser();
  const templates = await listTemplates(user.id);
  return templates.map((template) => ({
    ...template,
    content: {
      ...template.content,
      content: template.content.content?.slice(0, PREVIEW_BLOCKS),
    },
  }));
}

/** Saves a page as a template. Returns null if there is nothing on it. */
export async function saveTemplateAction(
  pageId: string,
): Promise<SavedTemplate | null> {
  const user = await requireUser();
  requireId(pageId);
  return saveTemplate(user.id, pageId);
}

export async function deleteTemplateAction(id: string): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await setTemplateDeleted(user.id, id, true);
}

export async function restoreTemplateAction(id: string): Promise<void> {
  const user = await requireUser();
  requireId(id);
  await setTemplateDeleted(user.id, id, false);
}

/** Fills an empty page from a template of the user or one that everyone has. */
export async function applyTemplateAction(
  pageId: string,
  templateId: string,
): Promise<void> {
  const user = await requireUser();
  requireId(pageId);
  let template = BUILT_IN_TEMPLATES.find(({ id }) => id === templateId);
  if (!template) {
    requireId(templateId);
    template = await getTemplate(user.id, templateId);
  }
  if (template) {
    await applyTemplate(user.id, pageId, template);
  }
  refresh();
}
