import { inArray, sql } from "drizzle-orm";

import { inParts } from "@/db/in-parts";
import { selectShown } from "@/db/pages/page-tasks";
import {
  changeTree,
  listSiblings,
  saveOrder,
  subtree,
} from "@/db/pages/page-tree";
import { pages, tasks } from "@/db/schema";
import { getLinkedPageIds, getTaskIds } from "@/lib/editor/blocks/block-ids";
import { copyContent } from "@/lib/editor/copy-content";
import { getCopyTitle } from "@/lib/pages/page-tree";

/** Gives every ID the one of its copy. */
const newIds = (ids: string[]) =>
  new Map(ids.map((id) => [id, crypto.randomUUID() as string]));

/**
 * Copies a page with the pages inside it, and puts the copy after it. Its tasks
 * become new tasks that are still to do and do not repeat. Returns the ID of the
 * copy, or null if the page is gone.
 */
export async function duplicatePage(
  userId: string,
  id: string,
  today: string,
): Promise<string | null> {
  return changeTree(userId, async (tx) => {
    const originals = await tx
      .select()
      .from(pages)
      .where(
        sql`${pages.id} in ${subtree(userId, id, sql`pages.deleted_at is null`)}`,
      );
    const root = originals.find((page) => page.id === id);
    if (!root) {
      return null;
    }

    const blockIds = originals.flatMap(({ content }) => getTaskIds(content));
    const shown = (
      await selectShown(tx, userId, inArray(tasks.blockId, blockIds))
    ).filter(({ deletedAt }) => deletedAt === null);
    const pageIds = newIds(originals.map(({ id }) => id));
    const taskIds = newIds(shown.map(({ id }) => id));
    const newBlockIds = newIds(shown.map(({ blockId }) => blockId!));

    const newPages = originals.map((page) => {
      const content =
        page.content &&
        copyContent(page.content, {
          blocks: newBlockIds,
          pages: pageIds,
          tasks: taskIds,
        });
      return {
        id: pageIds.get(page.id),
        userId,
        parentId: pageIds.get(page.parentId ?? "") ?? page.parentId,
        isFolder: page.isFolder,
        title: page === root ? getCopyTitle(page.title) : page.title,
        icon: page.icon,
        coverId: page.coverId,
        isWide: page.isWide,
        position: page.position,
        content,
        contentText: page.contentText,
        linkedPageIds: getLinkedPageIds(content),
      };
    });
    for (const part of inParts(newPages)) {
      await tx.insert(pages).values(part);
    }

    const byBlock = new Map(shown.map((task) => [task.blockId, task]));
    // A block that is in more than one of the pages gets a single task.
    const copied = new Set<string>();
    const newTasks = originals.flatMap((page) =>
      getTaskIds(page.content).flatMap((blockId) => {
        const task = byBlock.get(blockId);
        if (!task || copied.has(blockId)) {
          return [];
        }
        copied.add(blockId);
        const { title, notes, listId, projectId, steps, files } = task;
        const { dueDate, dueTime, priority } = task;
        return {
          id: taskIds.get(task.id),
          userId,
          pageId: pageIds.get(page.id),
          blockId: newBlockIds.get(blockId),
          title,
          notes,
          listId,
          projectId,
          steps: steps.map((step) => ({ ...step, done: false })),
          files,
          // It would be overdue from the start.
          dueDate: dueDate && dueDate < today ? today : dueDate,
          dueTime,
          priority,
        };
      }),
    );
    for (const part of inParts(newTasks)) {
      await tx.insert(tasks).values(part);
    }

    const copyId = pageIds.get(id)!;
    const siblings = await listSiblings(tx, userId, root.parentId);
    await saveOrder(
      tx,
      userId,
      siblings
        .filter((sibling) => sibling !== copyId)
        .flatMap((sibling) => (sibling === id ? [id, copyId] : [sibling])),
    );
    return copyId;
  });
}
