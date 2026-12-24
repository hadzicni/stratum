import type { JSONContent } from "@tiptap/core";

import { parsePageContent } from "@/lib/editor/content";
import { MAX_IMPORT_PAGES } from "@/lib/markdown/import-limits";
import type { PlannedPage } from "@/lib/markdown/import";
import { findPageIcon } from "@/lib/page-icons";
import { parsePageTitle } from "@/lib/page-input";
import { isId } from "@/lib/task-input";

export type NewPage = {
  id: string;
  parentId: string | null;
  isFolder: boolean;
  /** The place among the pages with the same parent. */
  position: number;
  title: string;
  icon: string | null;
  content: JSONContent | null;
  text: string;
};

/** Checks the pages of an import as sent by a browser. Each comes after its parent. */
export async function parseNewPages(value: unknown): Promise<NewPage[] | null> {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_IMPORT_PAGES
  ) {
    return null;
  }
  const pages: NewPage[] = [];
  /** How many pages there are inside each one. */
  const counts = new Map<string | null, number>([[null, 0]]);
  for (const page of value) {
    // Others are answered in between.
    await new Promise((resolve) => setImmediate(resolve));
    // A tab from before an update knows no folders.
    const {
      id,
      parentId,
      isFolder = false,
      icon,
      content,
      ...rest
    } = Object(page) as Partial<PlannedPage>;
    const title = parsePageTitle(rest.title);
    const position = parentId === undefined ? undefined : counts.get(parentId);
    if (
      !isId(id) ||
      counts.has(id) ||
      parentId === undefined ||
      position === undefined ||
      "error" in title ||
      typeof isFolder !== "boolean" ||
      (isFolder && content !== null) ||
      (icon !== null && !findPageIcon(icon))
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
    counts.set(id, 0);
    counts.set(parentId, position + 1);
    pages.push({
      id,
      parentId,
      isFolder,
      position,
      title: title.text,
      icon: icon as string | null,
      ...parsed,
    });
  }
  return pages;
}
