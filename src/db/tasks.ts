import { and, asc, eq, gt, isNull, lte, or, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { lists, tasks, type Task } from "@/db/schema";
import { nextDueDate } from "@/lib/repeat";
import type { TaskInput } from "@/lib/task-input";

const ownTask = (userId: string, id: string) =>
  and(eq(tasks.id, id), eq(tasks.userId, userId));

// A list of another user is ignored, like one that no longer exists.
const toColumns = (userId: string, { listId, ...input }: TaskInput) => ({
  ...input,
  listId: listId
    ? sql<string>`(select ${lists.id} from ${lists} where ${lists.id} = ${listId} and ${lists.userId} = ${userId})`
    : null,
});

const completedOn = (date: string, timeZone: string) =>
  sql`(${tasks.completedAt} at time zone ${timeZone})::date = ${date}::date`;

/**
 * Lists the user's open tasks due today or earlier, followed by tasks completed today.
 * `today` is the current calendar date in `timeZone`.
 */
export async function listTodayTasks(
  userId: string,
  today: string,
  timeZone: string,
): Promise<Task[]> {
  return getDb()
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        or(
          and(isNull(tasks.completedAt), lte(tasks.dueDate, today)),
          completedOn(today, timeZone),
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

/** Lists the open tasks of a list, followed by its tasks completed today. */
export async function listTasksInList(
  userId: string,
  listId: string,
  today: string,
  timeZone: string,
): Promise<Task[]> {
  return getDb()
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.listId, listId),
        or(isNull(tasks.completedAt), completedOn(today, timeZone)),
      ),
    )
    .orderBy(
      sql`${tasks.completedAt} is not null`,
      asc(tasks.dueDate),
      asc(tasks.createdAt),
      asc(tasks.id),
    );
}

export async function createTask(
  userId: string,
  input: TaskInput,
): Promise<void> {
  await getDb()
    .insert(tasks)
    .values({
      userId,
      ...toColumns(userId, input),
      repeatStart: input.repeat && input.dueDate,
    });
}

export async function updateTask(
  userId: string,
  id: string,
  input: TaskInput,
): Promise<void> {
  await getDb()
    .update(tasks)
    .set({
      ...toColumns(userId, input),
      // Starts a new series only if the date or the repetition changed.
      repeatStart: sql`case
        when ${input.repeat}::text is null then null
        when ${tasks.dueDate} = ${input.dueDate}::date and ${tasks.repeat} = ${input.repeat}::text then ${tasks.repeatStart}
        else ${input.dueDate}::date
      end`,
    })
    .where(ownTask(userId, id));
}

/** Completes a task. A repeating task is created again for its next date. */
export async function completeTask(
  userId: string,
  id: string,
  today: string,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [task] = await tx
      .update(tasks)
      .set({ completedAt: new Date() })
      .where(and(ownTask(userId, id), isNull(tasks.completedAt)))
      .returning();
    if (!task?.repeat) {
      return;
    }
    const { title, notes, listId, repeat, dueDate } = task;
    const repeatStart = task.repeatStart ?? dueDate;
    await tx
      .insert(tasks)
      .values({
        userId,
        title,
        notes,
        listId,
        repeat,
        repeatStart,
        repeatOf: id,
        // Skips dates that have already passed.
        dueDate: nextDueDate(
          repeat,
          repeatStart,
          dueDate > today ? dueDate : today,
        ),
      })
      .onConflictDoNothing({ target: tasks.repeatOf });
  });
}

/** Reopens a task and removes the open task its completion created. */
export async function reopenTask(userId: string, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx
      .update(tasks)
      .set({ completedAt: null })
      .where(ownTask(userId, id));
    await tx
      .delete(tasks)
      .where(
        and(
          eq(tasks.repeatOf, id),
          eq(tasks.userId, userId),
          isNull(tasks.completedAt),
        ),
      );
  });
}

export async function deleteTask(userId: string, id: string): Promise<void> {
  await getDb().delete(tasks).where(ownTask(userId, id));
}
