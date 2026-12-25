import { and, asc, desc, eq, notInArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { recentItems } from "@/db/schema";
import { MAX_RECENT } from "@/lib/recent-item";

const selectLatest = (userId: string) =>
  getDb()
    .select({ item: recentItems.item })
    .from(recentItems)
    .where(eq(recentItems.userId, userId))
    .orderBy(desc(recentItems.usedAt), asc(recentItems.item))
    .limit(MAX_RECENT);

/** Lists what a user opened or chose, the latest first. */
export async function listRecent(userId: string): Promise<string[]> {
  return (await selectLatest(userId)).map(({ item }) => item);
}

/** Puts an item first, and forgets the oldest if there are too many. */
export async function saveRecent(userId: string, item: string): Promise<void> {
  await getDb()
    .insert(recentItems)
    .values({ userId, item })
    .onConflictDoUpdate({
      target: [recentItems.userId, recentItems.item],
      set: { usedAt: sql`now()` },
    });
  await getDb()
    .delete(recentItems)
    .where(
      and(
        eq(recentItems.userId, userId),
        notInArray(recentItems.item, selectLatest(userId)),
      ),
    );
}
