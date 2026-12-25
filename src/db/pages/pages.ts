import { and, eq, sql, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import { findFile } from "@/db/files/files";
import { getPage } from "@/db/pages/page-queries";
import { changeTree, getNextPosition, isVisible } from "@/db/pages/page-tree";
import { freePage, visiblePage } from "@/db/pages/visible-pages";
import { pages } from "@/db/schema";

/** The time of an edit, unless the value is the same as before. */
const editedUnless = (same: SQL) =>
  sql`case when ${same} then ${pages.editedAt} else now() end`;

/** Creates an empty page or folder at the end. Returns null if its parent is gone. */
export async function createPage(
  userId: string,
  {
    parentId,
    title = "",
    isFolder = false,
  }: { parentId: string | null; title?: string; isFolder?: boolean },
): Promise<string | null> {
  return changeTree(userId, async (tx) => {
    if (parentId && !(await isVisible(tx, userId, parentId))) {
      return null;
    }
    const position = await getNextPosition(tx, userId, parentId);
    const [{ id }] = await tx
      .insert(pages)
      .values({ userId, parentId, isFolder, title, position })
      .returning({ id: pages.id });
    return id;
  });
}

export type RenameResult =
  | { status: "saved" }
  | { status: "conflict"; title: string }
  | { status: "missing" };

/**
 * Renames a page. With `expected`, it only replaces that title, so that a tab
 * with an outdated title does not overwrite a newer one unnoticed.
 */
export async function renamePage(
  userId: string,
  id: string,
  title: string,
  expected?: string,
): Promise<RenameResult> {
  const renamed = await getDb()
    .update(pages)
    .set({ title, editedAt: editedUnless(eq(pages.title, title)) })
    .where(
      and(
        freePage(userId, id),
        expected === undefined ? undefined : eq(pages.title, expected),
      ),
    )
    .returning({ id: pages.id });
  if (renamed.length > 0) {
    return { status: "saved" };
  }
  const page = await getPage(userId, id);
  if (!page || page.deletedAt) {
    return { status: "missing" };
  }
  return page.title === title
    ? { status: "saved" }
    : { status: "conflict", title: page.title };
}

export async function setPageIcon(
  userId: string,
  id: string,
  icon: string | null,
): Promise<void> {
  const same = sql`${pages.icon} is not distinct from ${icon}::text`;
  await getDb()
    .update(pages)
    .set({ icon, editedAt: editedUnless(same) })
    .where(freePage(userId, id));
}

/** Gives a page one of the images of its owner as its cover, or none. */
export async function setPageCover(
  userId: string,
  id: string,
  coverId: string | null,
): Promise<void> {
  if (coverId && !(await findFile(userId, coverId))?.type) {
    throw new Error("Invalid cover.");
  }
  const same = sql`${pages.coverId} is not distinct from ${coverId}::uuid`;
  await getDb()
    .update(pages)
    .set({ coverId, editedAt: editedUnless(same) })
    .where(freePage(userId, id));
}

export async function setPageFavorite(
  userId: string,
  id: string,
  favorite: boolean,
): Promise<void> {
  await getDb()
    .update(pages)
    .set({ favoritedAt: favorite ? new Date() : null })
    .where(visiblePage(userId, id));
}
