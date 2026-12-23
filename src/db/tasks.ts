import { and, asc, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { tasks, type Task } from "@/db/schema";

/**
 * Lists the user's open tasks due today or earlier, followed by tasks completed today.
 * `today` is the current calendar date in `timeZone`.
 */
export async function listTodayTasks(
  userId: string,
  today: string,
  timeZone: string,
): Promise<Task[]> {
  const completedOn = sql`(${tasks.completedAt} at time zone ${timeZone})::date`;
  return getDb()
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        or(
          and(isNull(tasks.completedAt), lte(tasks.dueDate, today)),
          and(
            isNotNull(tasks.completedAt),
            sql`${completedOn} = ${today}::date`,
          ),
        ),
      ),
    )
    .orderBy(
      sql`${tasks.completedAt} is not null`,
      asc(tasks.dueDate),
      asc(tasks.createdAt),
      asc(tasks.id),
    );
}

/** Lists the user's open tasks due after `today`, earliest first. */
export async function listUpcomingTasks(
  userId: string,
  today: string,
): Promise<Task[]> {
  return getDb()
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        isNull(tasks.completedAt),
        gt(tasks.dueDate, today),
      ),
    )
    .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.id));
}

export async function createTask(
  userId: string,
  title: string,
  dueDate: string,
): Promise<void> {
  await getDb().insert(tasks).values({ userId, title, dueDate });
}

export async function updateTask(
  userId: string,
  id: string,
  changes: { title: string; dueDate: string },
): Promise<void> {
  await getDb()
    .update(tasks)
    .set({ title: changes.title, dueDate: changes.dueDate })
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
}

export async function setTaskCompleted(
  userId: string,
  id: string,
  completed: boolean,
): Promise<void> {
  await getDb()
    .update(tasks)
    .set({ completedAt: completed ? new Date() : null })
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
}

export async function deleteTask(userId: string, id: string): Promise<void> {
  await getDb()
    .delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
}
