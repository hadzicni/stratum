import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { changeTree } from "@/db/pages/page-tree";
import { visiblePages } from "@/db/pages/visible-pages";
import { pages, tasks, type Task } from "@/db/schema";
import { isInTrashedPage } from "@/db/tasks/visible-tasks";

export type TrashedTask = Pick<
  Task,
  "id" | "title" | "dueDate" | "statusId" | "completedAt"
> & {
  /** The day the task was deleted, in the given time zone. */
  deletedOn: string;
};

/**
 * Lists the deleted tasks, latest first. Those of a page in the trash are left out,
 * because they come back or go for good with it.
 */
export async function listTrashedTasks(
  userId: string,
  timeZone: string,
): Promise<TrashedTask[]> {
  return getDb()
    .select({
      id: tasks.id,
      title: tasks.title,
      dueDate: tasks.dueDate,
      statusId: tasks.statusId,
      completedAt: tasks.completedAt,
      deletedOn: sql<string>`to_char(${tasks.deletedAt} at time zone ${timeZone}, 'YYYY-MM-DD')`,
    })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        isNotNull(tasks.deletedAt),
        sql`not ${isInTrashedPage}`,
      ),
    )
    .orderBy(desc(tasks.deletedAt), asc(tasks.id));
}

/** Deletes a task in the trash for good. */
export async function deleteTaskForever(
  userId: string,
  id: string,
): Promise<void> {
  await getDb()
    .delete(tasks)
    .where(
      and(
        eq(tasks.id, id),
        eq(tasks.userId, userId),
        isNotNull(tasks.deletedAt),
      ),
    );
}

/** Deletes everything in the trash for good: the pages with their tasks, and tasks. */
export async function emptyTrash(userId: string): Promise<void> {
  await changeTree(userId, async (tx) => {
    const inTrash = and(eq(pages.userId, userId), isNotNull(pages.deletedAt));
    // The foreign key would delete the pages inside those in the trash.
    await tx
      .update(pages)
      .set({ parentId: null })
      .where(
        and(
          visiblePages(userId),
          inArray(
            pages.parentId,
            tx.select({ id: pages.id }).from(pages).where(inTrash),
          ),
        ),
      );
    await tx.delete(pages).where(inTrash);
    await tx
      .delete(tasks)
      .where(and(eq(tasks.userId, userId), isNotNull(tasks.deletedAt)));
  });
}
