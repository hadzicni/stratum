import { and, eq, sql } from "drizzle-orm";
import type { JSONContent } from "@tiptap/core";

import { getDb } from "@/db";
import { syncPageTasks } from "@/db/pages/page-tasks";
import type { Tx } from "@/db/pages/page-tree";
import {
  getVersion,
  isWorthKeeping,
  keepVersion,
} from "@/db/pages/page-versions";
import { LOCKED } from "@/db/pages/pages";
import { visiblePage, ownPage } from "@/db/pages/visible-pages";
import { pages } from "@/db/schema";
import {
  getLinkedPageIds,
  getLinkedTaskIds,
  getTaskIds,
} from "@/lib/editor/blocks/block-ids";
import { parsePageContent, type PageContent } from "@/lib/editor/content";

export type SaveResult =
  | {
      status: "saved";
      revision: number;
      /** The page shows other tasks than before. */
      tasksChanged?: boolean;
    }
  | { status: "conflict"; revision: number; content: JSONContent | null }
  | { status: "refused"; reason: string }
  | { status: "missing" };

/**
 * What a change to the text needs to know about the page, which nobody else changes then.
 * Also says whether the page already has the next text.
 */
async function lockText(
  tx: Tx,
  userId: string,
  id: string,
  next: JSONContent | null = null,
) {
  const [page] = await tx
    .select({
      id: pages.id,
      userId: pages.userId,
      revision: pages.revision,
      content: pages.content,
      contentText: pages.contentText,
      editedAt: pages.editedAt,
      createdAt: pages.createdAt,
      isLocked: pages.isLocked,
      same: sql<boolean>`${pages.content} is not distinct from ${next && JSON.stringify(next)}::jsonb`,
    })
    .from(pages)
    .where(and(visiblePage(userId, id), eq(pages.isFolder, false)))
    .for("no key update");
  return page;
}

/** Writes the text of a page, whose tasks follow it. */
async function writeText(
  tx: Tx,
  page: NonNullable<Awaited<ReturnType<typeof lockText>>>,
  { content, text }: PageContent,
) {
  const { id, userId } = page;
  const revision = page.revision + 1;
  await tx
    .update(pages)
    .set({
      content,
      contentText: text,
      linkedPageIds: getLinkedPageIds(content),
      revision,
      editedAt: sql`now()`,
    })
    .where(ownPage(userId, id));
  const before = getTaskIds(page.content);
  const after = getTaskIds(content);
  const removed = before.filter((block) => !after.includes(block));
  const added = after.filter((block) => !before.includes(block));
  await syncPageTasks(tx, userId, id, { removed, added });
  return { revision, tasksChanged: removed.length + added.length > 0 };
}

/**
 * Saves the content of a page, if it still has the revision that the user
 * started from. Otherwise it returns the newer content.
 */
export async function savePageContent(
  userId: string,
  id: string,
  { baseRevision, content, text }: PageContent & { baseRevision: number },
): Promise<SaveResult> {
  return getDb().transaction(async (tx) => {
    const page = await lockText(tx, userId, id, content);
    if (!page) {
      return { status: "missing" };
    }
    // The answer to an earlier attempt may have been lost on the way.
    if (page.same) {
      return { status: "saved", revision: page.revision };
    }
    if (page.isLocked) {
      return LOCKED;
    }
    if (page.revision !== baseRevision) {
      const { revision, content } = page;
      return { status: "conflict", revision, content };
    }
    if (await isWorthKeeping(tx, page, text)) {
      await keepVersion(tx, page);
    }
    const { revision, tasksChanged } = await writeText(tx, page, {
      content,
      text,
    });
    const linkedBefore = getLinkedTaskIds(page.content);
    const hasNewLinks = getLinkedTaskIds(content).some(
      (id) => !linkedBefore.includes(id),
    );
    return {
      status: "saved",
      revision,
      ...((tasksChanged || hasNewLinks) && { tasksChanged: true }),
    };
  });
}

/**
 * Gives a page the text of an earlier version. What it has now is kept as a version too,
 * whose ID is returned. Returns null if the page or the version is gone.
 */
export async function restoreVersion(
  userId: string,
  id: string,
  versionId: string,
): Promise<string | null> {
  return getDb().transaction(async (tx) => {
    const page = await lockText(tx, userId, id);
    const version = page && (await getVersion(userId, id, versionId, tx));
    if (!version) {
      return null;
    }
    const parsed = parsePageContent(JSON.stringify(version.content));
    if ("error" in parsed) {
      throw new Error("Invalid version.");
    }
    const keptId = await keepVersion(tx, page);
    await writeText(tx, page, parsed);
    return keptId;
  });
}
