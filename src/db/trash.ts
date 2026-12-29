import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import { getDb } from "@/db";
import { changeTree } from "@/db/pages/page-tree";
import { pages, tasks, user, type Task } from "@/db/schema";
import { isInTrashedPage } from "@/db/tasks/visible-tasks";
import { TRASH_DAYS } from "@/lib/pages/trash-days";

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

/**
 * Deletes everything in the trash for good that has been there for some days: the pages with
 * their tasks, and tasks.
 */
export async function emptyTrash(userId: string, days = 0): Promise<void> {
  await changeTree(userId, async (tx) => {
    const isOld = (deletedAt: AnyPgColumn) =>
      and(
        isNotNull(deletedAt),
        lte(deletedAt, sql`now() - make_interval(days => ${days})`),
      );
    const inTrash = and(eq(pages.userId, userId), isOld(pages.deletedAt));
    // The foreign key would delete the pages inside those in the trash.
    await tx
      .update(pages)
      .set({ parentId: null })
      .where(
        and(
          eq(pages.userId, userId),
          sql`not coalesce(${isOld(pages.deletedAt)}, false)`,
          inArray(
            pages.parentId,
            tx.select({ id: pages.id }).from(pages).where(inTrash),
          ),
        ),
      );
    await tx.delete(pages).where(inTrash);
    await tx
      .delete(tasks)
      .where(and(eq(tasks.userId, userId), isOld(tasks.deletedAt)));
  });
}

/** Whether things in the trash of a user are deleted after a while. */
export async function doesTrashExpire(userId: string): Promise<boolean> {
  const [found] = await getDb()
    .select({ trashExpires: user.trashExpires })
    .from(user)
    .where(eq(user.id, userId));
  return found?.trashExpires ?? false;
}

export async function setTrashExpires(
  userId: string,
  trashExpires: boolean,
): Promise<void> {
  await getDb().update(user).set({ trashExpires }).where(eq(user.id, userId));
}

/** Empties the trash of those who want that, and returns how many there were. */
export async function deleteExpiredTrash(): Promise<number> {
  const db = getDb();
  const isExpired = (deletedAt: AnyPgColumn) =>
    lte(deletedAt, sql`now() - make_interval(days => ${TRASH_DAYS})`);
  const users = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(
        user.trashExpires,
        or(
          exists(
            db
              .select()
              .from(pages)
              .where(
                and(eq(pages.userId, user.id), isExpired(pages.deletedAt)),
              ),
          ),
          exists(
            db
              .select()
              .from(tasks)
              .where(
                and(eq(tasks.userId, user.id), isExpired(tasks.deletedAt)),
              ),
          ),
        ),
      ),
    );
  for (const { id } of users) {
    await emptyTrash(id, TRASH_DAYS);
  }
  return users.length;
}
