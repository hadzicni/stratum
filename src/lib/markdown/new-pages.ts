import type { JSONContent } from "@tiptap/core";

import { parseDueDate } from "@/lib/dates/due-date";
import { parsePageContent } from "@/lib/editor/content";
import { MAX_IMPORT_PAGES } from "@/lib/markdown/import-limits";
import type { PlannedPage } from "@/lib/markdown/import";
import { findPageIcon } from "@/lib/pages/page-icons";
import { parsePageTitle } from "@/lib/pages/page-input";
import { isId } from "@/lib/tasks/task-input";

export type NewPage = {
  id: string;
  parentId: string | null;
  isFolder: boolean;
  /** The place among the pages with the same parent. */
  position: number;
  title: string;
  icon: string | null;
  coverId: string | null;
  content: JSONContent | null;
  text: string;
  /** The date that the page is the note of. */
  day: string | null;
};

/** Checks the pages of an import as sent by a browser. Each comes after its parent. */
export async function parseNewPages(value: unknown): Promise<NewPage[] | null> {
  if (!Array.isArray(value) || value.length > MAX_IMPORT_PAGES) {
    return null;
  }
  const pages: NewPage[] = [];
  const days = new Set<string>();
  /** How many pages there are inside each one. */
  const counts = new Map<string | null, number>([[null, 0]]);
  for (const page of value) {
    // Others are answered in between.
    await new Promise((resolve) => setImmediate(resolve));
    const { id, parentId, isFolder, icon, content, day, ...rest } = Object(
      page,
    ) as Partial<PlannedPage>;
    // A tab from before an update does not send it.
    const { coverId = null } = rest;
    const title = parsePageTitle(rest.title);
    const notedDay = day === undefined ? null : parseDueDate(day);
    const position = parentId === undefined ? undefined : counts.get(parentId);
    if (
      !isId(id) ||
      counts.has(id) ||
      parentId === undefined ||
      position === undefined ||
      "error" in title ||
      typeof isFolder !== "boolean" ||
      (isFolder && content !== null) ||
      (day !== undefined &&
        (!notedDay || days.has(notedDay) || parentId !== null || isFolder)) ||
      (icon !== null && !findPageIcon(icon)) ||
      (coverId !== null && !isId(coverId))
    ) {
      return null;
    }
    const parsed =
      content === null
        ? { content, text: "" }
        : parsePageContent(JSON.stringify(content));
    if ("error" in parsed) {
      return null;
    }
    if (notedDay) {
      days.add(notedDay);
    }
    counts.set(id, 0);
    counts.set(parentId, position + 1);
    pages.push({
      id,
      parentId,
      isFolder,
      position,
      title: title.text,
      icon: icon as string | null,
      coverId,
      day: notedDay,
      ...parsed,
    });
  }
  return pages;
}
