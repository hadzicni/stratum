import { and, asc, eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { lists, type List } from "@/db/schema";

const ownList = (userId: string, id: string) =>
  and(eq(lists.id, id), eq(lists.userId, userId));

/** Lists the user's lists by name, ignoring case. */
export async function listLists(userId: string): Promise<List[]> {
  return getDb()
    .select()
    .from(lists)
    .where(eq(lists.userId, userId))
    .orderBy(sql`lower(${lists.name})`, asc(lists.id));
}

export async function createList(
  userId: string,
  name: string,
): Promise<string> {
  const [{ id }] = await getDb()
    .insert(lists)
    .values({ userId, name })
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

/** Deletes a list. Its tasks stay, without a list. */
export async function deleteList(userId: string, id: string): Promise<void> {
  await getDb().delete(lists).where(ownList(userId, id));
}
