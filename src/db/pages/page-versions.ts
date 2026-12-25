import type { JSONContent } from "@tiptap/core";
import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { pageVersions, tasks, type Page } from "@/db/schema";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import { mapContent } from "@/lib/editor/copy-content";
import {
  countWords,
  isLargeLoss,
  KEEP_ALL_DAYS,
  KEEP_DAYS,
  KEEP_EVERY_MINUTES,
} from "@/lib/pages/page-versions";
import { isEmptyContent } from "@/lib/pages/templates";

type Db = Pick<ReturnType<typeof getDb>, "$count" | "insert" | "select">;

type Written = Pick<
  Page,
  "id" | "userId" | "content" | "contentText" | "editedAt" | "createdAt"
>;

/** A version as shown in the list, without its text. */
export type PageVersion = { id: string; words: number; editedAt: Date };

const summary = {
  id: pageVersions.id,
  words: pageVersions.words,
  editedAt: pageVersions.editedAt,
};

/**
 * Whether to keep the text of a page before another one takes its place. While someone
 * writes, that is only now and then, but always before much of it goes.
 */
export async function isWorthKeeping(
  db: Db,
  { id, content, contentText, createdAt }: Written,
  nextText: string,
): Promise<boolean> {
  if (isEmptyContent(content)) {
    return false;
  }
  if (isLargeLoss(contentText, nextText)) {
    return true;
  }
  // What was only just begun, or added by an import, is not a version yet.
  if (Date.now() - createdAt.getTime() < KEEP_EVERY_MINUTES * 60_000) {
    return false;
  }
  const keptLately = and(
    eq(pageVersions.pageId, id),
    gt(
      pageVersions.keptAt,
      sql`now() - make_interval(mins => ${KEEP_EVERY_MINUTES})`,
    ),
  );
  return (await db.$count(pageVersions, keptLately)) === 0;
}

/** Keeps the text that a page has as a version, and returns its ID. */
export async function keepVersion(
  db: Db,
  { id, userId, content, contentText, editedAt }: Written,
): Promise<string> {
  const [version] = await db
    .insert(pageVersions)
    .values({
      pageId: id,
      userId,
      content: content ?? { type: "doc", content: [{ type: "paragraph" }] },
      words: countWords(contentText),
      editedAt,
    })
    .returning({ id: pageVersions.id });
  return version.id;
}

/** Lists the versions of a page, the latest first. */
export async function listVersions(
  userId: string,
  pageId: string,
): Promise<PageVersion[]> {
  return getDb()
    .select(summary)
    .from(pageVersions)
    .where(
      and(eq(pageVersions.userId, userId), eq(pageVersions.pageId, pageId)),
    )
    .orderBy(
      desc(pageVersions.editedAt),
      desc(pageVersions.keptAt),
      asc(pageVersions.id),
    );
}

/** Returns a version with its text, without the tasks that were deleted for good. */
export async function getVersion(
  userId: string,
  pageId: string,
  id: string,
  db: Pick<Db, "select"> = getDb(),
): Promise<(PageVersion & { content: JSONContent }) | undefined> {
  const [version] = await db
    .select({ ...summary, content: pageVersions.content })
    .from(pageVersions)
    .where(
      and(
        eq(pageVersions.id, id),
        eq(pageVersions.pageId, pageId),
        eq(pageVersions.userId, userId),
      ),
    );
  if (!version) {
    return undefined;
  }
  const found = await db
    .select({ blockId: tasks.blockId })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        inArray(tasks.blockId, getTaskIds(version.content)),
      ),
    );
  const known = new Set(found.map(({ blockId }) => blockId));
  return {
    ...version,
    content: mapContent(version.content, (node) =>
      node.type === "task" && node.attrs?.id && !known.has(node.attrs.id)
        ? null
        : node,
    ),
  };
}

/**
 * Deletes the versions of everyone that are too old. Of those from more than a few days
 * ago, only the last one of each day stays. Returns how many went.
 */
export async function deleteOldVersions(): Promise<number> {
  const { rowCount } = await getDb().execute(sql`
    delete from page_versions
    where kept_at < now() - make_interval(days => ${KEEP_DAYS})
    or id in (
      select id from (
        select id, row_number() over (
          partition by page_id, (edited_at at time zone 'UTC')::date
          order by edited_at desc, kept_at desc
        ) as place
        from page_versions
        where kept_at < now() - make_interval(days => ${KEEP_ALL_DAYS})
      ) as older
      where place > 1
    )
  `);
  return rowCount ?? 0;
}
