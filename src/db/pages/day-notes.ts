import { and, between, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { changeTree, getNextPosition } from "@/db/pages/page-tree";
import { pages } from "@/db/schema";
import { getDayNoteTitle, type DayNote } from "@/lib/pages/day-note";

const EXCERPT_LENGTH = 200;

/** Lists the pages of the days in a range that have something on them. */
export async function listDayNotes(
  userId: string,
  { from, to }: { from: string; to: string },
): Promise<DayNote[]> {
  const blocks = sql`${pages.content} -> 'content'`;
  return getDb()
    .select({
      id: pages.id,
      day: sql<string>`${pages.day}`,
      excerpt: sql<string>`left(${pages.contentText}, ${EXCERPT_LENGTH})`,
    })
    .from(pages)
    .where(
      and(
        eq(pages.userId, userId),
        isNull(pages.deletedAt),
        between(pages.day, from, to),
        // An empty page has a single paragraph without text.
        sql`(
          ${pages.contentText} <> ''
          or jsonb_array_length(${blocks}) > 1
          or ${blocks} -> 0 ->> 'type' <> 'paragraph'
        )`,
      ),
    );
}

type Tx = Parameters<Parameters<typeof changeTree>[1]>[0];

/**
 * Finds the pages of days, by their day. One in the trash stops being the page of its
 * day, so that a new one can exist next to it.
 */
export async function findDayNotes(
  tx: Tx,
  userId: string,
  days: string[],
): Promise<Map<string | null, string>> {
  const ofDays = and(eq(pages.userId, userId), inArray(pages.day, days));
  await tx
    .update(pages)
    .set({ day: null })
    .where(and(ofDays, isNotNull(pages.deletedAt)));
  const notes = await tx
    .select({ id: pages.id, day: pages.day })
    .from(pages)
    .where(ofDays);
  return new Map(notes.map(({ id, day }) => [day, id]));
}

/** Returns the page of a day, and creates it if there is none. */
export async function openDayNote(
  userId: string,
  day: string,
): Promise<{ id: string; created: boolean }> {
  return changeTree(userId, async (tx) => {
    const known = (await findDayNotes(tx, userId, [day])).get(day);
    if (known) {
      return { id: known, created: false };
    }
    const [{ id }] = await tx
      .insert(pages)
      .values({
        userId,
        day,
        title: getDayNoteTitle(day),
        position: await getNextPosition(tx, userId, null),
      })
      .returning({ id: pages.id });
    return { id, created: true };
  });
}
