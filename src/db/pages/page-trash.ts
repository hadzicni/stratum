import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { changeTree, subtree, isVisible, type Tx } from "@/db/pages/page-tree";
import { freePage, ownPage } from "@/db/pages/visible-pages";
import { pages, type Page } from "@/db/schema";

const deletedTogetherWith = (id: string) =>
  sql`pages.deleted_at = (select deleted_at from pages where id = ${id})`;

/** Moves a page and the pages inside it to the trash. */
export async function trashPage(
  userId: string,
  id: string,
  db?: Tx,
): Promise<void> {
  await changeTree(
    userId,
    async (tx) => {
      if ((await tx.$count(pages, freePage(userId, id))) > 0) {
        await tx
          .update(pages)
          .set({ deletedAt: sql`now()` })
          .where(
            sql`${pages.id} in ${subtree(userId, id, sql`pages.deleted_at is null`)}`,
          );
      }
    },
    db,
  );
}

/**
 * Restores a page with the pages that went to the trash together with it. It
 * moves to the top level if the page around it is not there anymore.
 */
export async function restorePage(userId: string, id: string): Promise<void> {
  await changeTree(userId, async (tx) => {
    const [page] = await tx.select().from(pages).where(ownPage(userId, id));
    if (!page?.deletedAt) {
      return;
    }
    await tx
      .update(pages)
      .set({ deletedAt: null })
      .where(
        sql`${pages.id} in ${subtree(userId, id, deletedTogetherWith(id))}`,
      );
    if (page.parentId && !(await isVisible(tx, userId, page.parentId))) {
      await tx.update(pages).set({ parentId: null }).where(ownPage(userId, id));
    }
  });
}

/**
 * Deletes a page in the trash for good, with the pages that went there together
 * with it. Pages inside it that were deleted on their own stay in the trash.
 */
export async function deletePageForever(
  userId: string,
  id: string,
): Promise<void> {
  await changeTree(userId, async (tx) => {
    const together = subtree(userId, id, deletedTogetherWith(id));
    await tx
      .update(pages)
      .set({ parentId: null })
      .where(
        and(
          eq(pages.userId, userId),
          sql`${pages.parentId} in ${together}`,
          sql`${pages.id} not in ${together}`,
        ),
      );
    // The foreign key deletes the pages inside it.
    await tx
      .delete(pages)
      .where(and(ownPage(userId, id), isNotNull(pages.deletedAt)));
  });
}

export type TrashedPage = Pick<Page, "id" | "isFolder" | "title" | "icon"> & {
  /** The day the page was deleted, in the given time zone. */
  deletedOn: string;
  /** How many pages inside it went to the trash together with it, without folders. */
  pagesInside: number;
};

/**
 * Lists what was moved to the trash, latest first. Pages that were deleted
 * together with the page around them are only counted.
 */
export async function listTrash(
  userId: string,
  timeZone: string,
): Promise<TrashedPage[]> {
  const deleted = await getDb()
    .select({
      id: pages.id,
      parentId: pages.parentId,
      isFolder: pages.isFolder,
      title: pages.title,
      icon: pages.icon,
      // As text, because a Date drops the microseconds.
      deletedAt: sql<string>`${pages.deletedAt}::text`,
      deletedOn: sql<string>`to_char(${pages.deletedAt} at time zone ${timeZone}, 'YYYY-MM-DD')`,
    })
    .from(pages)
    .where(and(eq(pages.userId, userId), isNotNull(pages.deletedAt)))
    .orderBy(desc(pages.deletedAt), asc(pages.id));
  const byId = new Map(deleted.map((page) => [page.id, page]));
  const pagesInside = new Map<string, number>();
  const roots = deleted.filter((page) => {
    let root = page;
    let parent = byId.get(root.parentId ?? "");
    while (parent?.deletedAt === root.deletedAt) {
      root = parent;
      parent = byId.get(root.parentId ?? "");
    }
    if (root !== page && !page.isFolder) {
      pagesInside.set(root.id, (pagesInside.get(root.id) ?? 0) + 1);
    }
    return root === page;
  });
  return roots.map(({ id, isFolder, title, icon, deletedOn }) => ({
    id,
    isFolder,
    title,
    icon,
    deletedOn,
    pagesInside: pagesInside.get(id) ?? 0,
  }));
}
