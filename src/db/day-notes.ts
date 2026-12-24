import { and, between, eq, isNotNull, isNull, max, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { changeTree } from "@/db/pages";
import { pages } from "@/db/schema";
import { getDayNoteTitle, type DayNote } from "@/lib/day-note";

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

/**
 * Returns the page of a day, and creates it if there is none. One in the trash
 * stops being the page of that day, so that both can exist.
 */
export async function openDayNote(
  userId: string,
  day: string,
): Promise<{ id: string; created: boolean }> {
  return changeTree(userId, async (tx) => {
    const ofDay = and(eq(pages.userId, userId), eq(pages.day, day));
    const [note] = await tx
      .select({ id: pages.id })
      .from(pages)
      .where(and(ofDay, isNull(pages.deletedAt)));
    if (note) {
      return { id: note.id, created: false };
    }
    await tx
      .update(pages)
      .set({ day: null })
      .where(and(ofDay, isNotNull(pages.deletedAt)));
    const [{ last }] = await tx
      .select({ last: max(pages.position) })
      .from(pages)
      .where(and(eq(pages.userId, userId), isNull(pages.parentId)));
    const [{ id }] = await tx
      .insert(pages)
      .values({
        userId,
        day,
        title: getDayNoteTitle(day),
        position: (last ?? -1) + 1,
      })
      .returning({ id: pages.id });
    return { id, created: true };
  });
}
