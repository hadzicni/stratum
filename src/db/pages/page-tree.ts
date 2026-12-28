import { and, asc, eq, isNull, max, sql, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import {
  freePage,
  visiblePage,
  visiblePages,
  ownPage,
} from "@/db/pages/visible-pages";
import { pages, user } from "@/db/schema";

export type Tx = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

/**
 * Runs changes to the page tree of a user one after the other, so that two moves
 * at the same time cannot put two pages inside each other. Given a transaction, they are
 * a part of that.
 */
export function changeTree<T>(
  userId: string,
  change: (tx: Tx) => Promise<T>,
  db: Pick<ReturnType<typeof getDb>, "transaction"> = getDb(),
) {
  return db.transaction(async (tx) => {
    await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for("no key update");
    return change(tx);
  });
}

/** Selects the IDs of a page and of the pages inside it that match. */
export const subtree = (userId: string, id: string, condition: SQL) => sql`(
  with recursive subtree as (
    select id from pages
    where id = ${id} and user_id = ${userId} and ${condition}
    union
    select pages.id from pages
    join subtree on pages.parent_id = subtree.id
    where pages.user_id = ${userId} and ${condition}
  )
  select id from subtree
)`;

/** The position after the last page inside of a parent, or at the top level. */
export async function getNextPosition(
  db: Pick<ReturnType<typeof getDb>, "select">,
  userId: string,
  parentId: string | null,
): Promise<number> {
  const [{ last }] = await db
    .select({ last: max(pages.position) })
    .from(pages)
    .where(and(visiblePages(userId), inParent(parentId)));
  return (last ?? -1) + 1;
}

/** Lists the IDs of the pages with the same parent, in their order. */
export async function listSiblings(
  tx: Tx,
  userId: string,
  parentId: string | null,
): Promise<string[]> {
  const siblings = await tx
    .select({ id: pages.id })
    .from(pages)
    .where(and(visiblePages(userId), inParent(parentId)))
    .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id));
  return siblings.map(({ id }) => id);
}

/** Puts pages with the same parent into an order. */
export const saveOrder = (tx: Tx, userId: string, order: string[]) =>
  tx.execute(sql`
    update pages set position = ordered.position - 1
    from unnest(${sql.param(order)}::uuid[]) with ordinality as ordered (id, position)
    where pages.id = ordered.id and pages.user_id = ${userId}
  `);

/**
 * Moves a page into another page or to the top level, before the given page or
 * to the end. Returns false if that is not possible.
 */
export async function movePage(
  userId: string,
  id: string,
  { parentId, beforeId }: { parentId: string | null; beforeId: string | null },
): Promise<boolean> {
  if (beforeId === id) {
    return false;
  }
  return changeTree(userId, async (tx) => {
    if ((await tx.$count(pages, freePage(userId, id))) === 0) {
      return false;
    }
    if (parentId) {
      const inside = sql`${parentId}::uuid in ${subtree(userId, id, sql`true`)}`;
      const [target] = await tx
        .select({ inside: sql<boolean>`${inside}` })
        .from(pages)
        .where(visiblePage(userId, parentId));
      // A page cannot move into itself or into a page inside it.
      if (!target || target.inside) {
        return false;
      }
    }
    const siblings = await listSiblings(tx, userId, parentId);
    const order = siblings.filter((page) => page !== id);
    const index = beforeId ? order.indexOf(beforeId) : order.length;
    if (index === -1) {
      return false;
    }
    order.splice(index, 0, id);
    await tx.update(pages).set({ parentId }).where(ownPage(userId, id));
    await saveOrder(tx, userId, order);
    return true;
  });
}

const inParent = (parentId: string | null) =>
  parentId ? eq(pages.parentId, parentId) : isNull(pages.parentId);

export async function isVisible(tx: Tx, userId: string, id: string) {
  const found = await tx
    .select({ id: pages.id })
    .from(pages)
    .where(visiblePage(userId, id));
  return found.length > 0;
}
