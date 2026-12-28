import { and, asc, eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { lists, type List } from "@/db/schema";
import { lockOrder, saveOrder } from "@/db/tasks/statuses";
import { insertBefore } from "@/lib/tasks/board";

const ownList = (userId: string, id: string) =>
  and(eq(lists.id, id), eq(lists.userId, userId));

const listOrder = [asc(lists.position), asc(lists.createdAt), asc(lists.id)];

/** Lists the user's lists in their order. */
export async function listLists(userId: string): Promise<List[]> {
  return getDb()
    .select()
    .from(lists)
    .where(eq(lists.userId, userId))
    .orderBy(...listOrder);
}

/** Adds a list after the others. */
export async function createList(
  userId: string,
  name: string,
): Promise<string> {
  const [{ id }] = await getDb()
    .insert(lists)
    .values({
      userId,
      name,
      position: sql`(
        select coalesce(max(position), 0) + 1 from lists where user_id = ${userId}
      )`,
    })
    .returning({ id: lists.id });
  return id;
}

export async function renameList(
  userId: string,
  id: string,
  name: string,
): Promise<void> {
  await getDb().update(lists).set({ name }).where(ownList(userId, id));
}

export async function setListIcon(
  userId: string,
  id: string,
  icon: string | null,
): Promise<void> {
  await getDb().update(lists).set({ icon }).where(ownList(userId, id));
}

/** Puts a list before another one, or at the end. */
export async function moveList(
  userId: string,
  id: string,
  beforeId: string | null,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    const rows = await tx
      .select({ id: lists.id })
      .from(lists)
      .where(eq(lists.userId, userId))
      .orderBy(...listOrder);
    const ids = rows.map(({ id }) => id);
    if (ids.includes(id)) {
      await saveOrder(tx, lists, userId, insertBefore(ids, id, beforeId));
    }
  });
}

/** Deletes a list. Its tasks stay, without a list. */
export async function deleteList(
  userId: string,
  id: string,
  db: Pick<ReturnType<typeof getDb>, "delete"> = getDb(),
): Promise<void> {
  await db.delete(lists).where(ownList(userId, id));
}
