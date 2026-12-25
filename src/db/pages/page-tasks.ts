import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { getDb } from "@/db";
import { visiblePage } from "@/db/pages/visible-pages";
import { projectOfPage } from "@/db/projects/visible-projects";
import { pages, tasks, type Task } from "@/db/schema";
import { dependencies, type Dependencies } from "@/db/tasks/dependencies";
import { createTask } from "@/db/tasks/tasks";
import type { TaskInput } from "@/lib/tasks/task-input";

type Db = Pick<ReturnType<typeof getDb>, "selectDistinctOn" | "update">;

/** Selects the task that each block shows: the open one of a repeating task. */
export const selectShown = (
  db: Db,
  userId: string,
  condition: SQL | undefined,
) =>
  db
    .selectDistinctOn([tasks.blockId], {
      ...getTableColumns(tasks),
      ...dependencies,
    })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), isNotNull(tasks.blockId), condition))
    .orderBy(
      asc(tasks.blockId),
      sql`${tasks.deletedAt} is not null`,
      sql`${tasks.completedAt} is not null`,
      desc(tasks.completedAt),
      desc(tasks.deletedAt),
      asc(tasks.id),
    );

/**
 * Lists the tasks of the blocks in a page, also deleted ones and those of a page
 * in the trash.
 */
export async function listPageTasks(
  userId: string,
  pageId: string,
  blockIds: string[],
): Promise<(Task & Dependencies)[]> {
  return selectShown(
    getDb(),
    userId,
    // Copied blocks show the task of another page.
    or(eq(tasks.pageId, pageId), inArray(tasks.blockId, blockIds)),
  );
}

/** Creates a task for a block. Returns null if the page is gone. */
export async function createPageTask(
  userId: string,
  block: { pageId: string; blockId: string },
  input: TaskInput,
): Promise<Task | null> {
  const [page] = await getDb()
    .select({ id: pages.id })
    .from(pages)
    .where(and(visiblePage(userId, block.pageId), eq(pages.isFolder, false)));
  return page ? createTask(userId, input, block) : null;
}

/**
 * Follows the blocks of a page after a change to its text: a removed block
 * deletes its task, and one that comes back restores it. A block that was moved
 * here from another page brings its task along.
 */
export async function syncPageTasks(
  db: Db,
  userId: string,
  pageId: string,
  { removed, added }: { removed: string[]; added: string[] },
): Promise<void> {
  if (removed.length > 0) {
    const shown = await selectShown(
      db,
      userId,
      inArray(tasks.blockId, removed),
    );
    // What was completed before stays in the list of completed tasks.
    await db
      .update(tasks)
      .set({ deletedAt: new Date() })
      .where(
        and(
          eq(tasks.userId, userId),
          // The block may already be in another page.
          eq(tasks.pageId, pageId),
          isNull(tasks.deletedAt),
          inArray(
            tasks.id,
            shown.map(({ id }) => id),
          ),
        ),
      );
  }
  if (added.length > 0) {
    await db
      .update(tasks)
      .set({
        pageId,
        projectId: sql`coalesce(${projectOfPage(pageId)}, ${tasks.projectId})`,
      })
      .where(and(eq(tasks.userId, userId), inArray(tasks.blockId, added)));
    const open = await selectShown(
      db,
      userId,
      and(
        inArray(tasks.blockId, added),
        isNull(tasks.deletedAt),
        isNull(tasks.completedAt),
      ),
    );
    const openBlocks = new Set(open.map(({ blockId }) => blockId));
    const deleted = await db
      .selectDistinctOn([tasks.blockId])
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          inArray(tasks.blockId, added),
          isNotNull(tasks.deletedAt),
        ),
      )
      .orderBy(asc(tasks.blockId), desc(tasks.deletedAt), asc(tasks.id));
    await db
      .update(tasks)
      .set({ deletedAt: null })
      .where(
        and(
          eq(tasks.userId, userId),
          inArray(
            tasks.id,
            deleted
              .filter(({ blockId }) => !openBlocks.has(blockId))
              .map(({ id }) => id),
          ),
        ),
      );
  }
}
