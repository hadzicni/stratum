import {
  and,
  asc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  ne,
  sql,
  TransactionRollbackError,
  type SQLWrapper,
} from "drizzle-orm";

import { getDb } from "@/db";
import { projectOfPage, visibleProject } from "@/db/projects/visible-projects";
import { lists, pages, projects, tasks, type Task } from "@/db/schema";
import { listFiles } from "@/db/files/files";
import { findOpenBlockers, saveWaitsFor } from "@/db/tasks/dependencies";
import { findStatusId, lockOrder } from "@/db/tasks/statuses";
import { boardOrder, inStatus, saveTaskOrder } from "@/db/tasks/task-order";
import { visibleTo } from "@/db/tasks/visible-tasks";
import { getStartAfterMove, nextDueDate } from "@/lib/dates/repeat";
import type { StoredFile } from "@/lib/files/files";
import type { SaveResult } from "@/lib/save-result";
import { getColumn, insertBefore, type BoardMove } from "@/lib/tasks/board";
import {
  parseTask,
  type TaskInput,
  type TaskMove,
} from "@/lib/tasks/task-input";
import {
  describeConflict,
  findConflicts,
  getTaskFields,
  type TaskFields,
} from "@/lib/tasks/task-merge";

const ownTask = (userId: string, id: string) =>
  and(eq(tasks.id, id), visibleTo(userId));

// A list of another user is ignored, like one that no longer exists.
export const toOwnList = (userId: string, listId: string | null) =>
  listId &&
  sql<string>`(select ${lists.id} from ${lists} where ${lists.id} = ${listId} and ${lists.userId} = ${userId})`;

/**
 * The project of a task: the one whose notes it is written in, or the chosen one. That of
 * another user is ignored.
 */
export const toOwnProject = (
  userId: string,
  projectId: string | null,
  pageId: SQLWrapper | string | null = tasks.pageId,
) => sql<string | null>`coalesce(
  ${pageId && projectOfPage(pageId)},
  ${
    projectId &&
    getDb()
      .select({ id: projects.id })
      .from(projects)
      .where(visibleProject(userId, projectId))
  }
)::uuid`;

/** Those that the user has, as they are stored. The others are left out. */
export function toOwnFiles(
  files: Pick<StoredFile, "id">[],
  ownFiles: StoredFile[],
): StoredFile[] {
  const byId = new Map(ownFiles.map((file) => [file.id, file]));
  return files.flatMap(({ id }) => byId.get(id) ?? []);
}

const findFiles = (
  userId: string,
  { files = [] }: Partial<TaskInput>,
  db?: Parameters<typeof listFiles>[2],
) =>
  listFiles(
    userId,
    files.map(({ id }) => id),
    db,
  );

/** For what changes a task, but not for its place or for the trash. */
export const edited = { editedAt: sql`now()` };

const toColumns = (
  userId: string,
  { listId, projectId, files, ...input }: Omit<TaskInput, "waitsFor">,
  ownFiles: StoredFile[],
) => ({
  ...input,
  ...(files && { files: toOwnFiles(files, ownFiles) }),
  listId: toOwnList(userId, listId),
  ...(projectId !== undefined && {
    projectId: toOwnProject(userId, projectId),
  }),
});

type Transactions = Pick<ReturnType<typeof getDb>, "transaction">;

/** Creates a task, for the given block if it is written in a page. */
export async function createTask(
  userId: string,
  input: TaskInput,
  block?: { pageId: string; blockId: string },
): Promise<Task> {
  const ownFiles = await findFiles(userId, input);
  const [task] = await getDb()
    .insert(tasks)
    .values({
      userId,
      ...toColumns(userId, input, ownFiles),
      projectId: toOwnProject(
        userId,
        input.projectId ?? null,
        block?.pageId ?? null,
      ),
      ...block,
      repeatStart: input.repeat && input.dueDate,
    })
    .returning();
  return task;
}

/** A reason not to save a task, and how it is now if someone has to look at that. */
export type TaskUpdate = SaveResult & { current?: TaskFields };

const CIRCLE = "These tasks would wait for each other in a circle.";

/**
 * Changes the given fields of a task, and leaves the others as they are now. With `before`,
 * which is how the user knows it, nothing is replaced that has changed since.
 */
export async function updateTask(
  userId: string,
  id: string,
  changes: Partial<TaskInput>,
  before: Partial<TaskInput> = {},
): Promise<TaskUpdate> {
  return getDb()
    .transaction(async (tx): Promise<TaskUpdate> => {
      if (changes.waitsFor) {
        await lockOrder(tx, userId);
      }
      const [task] = await tx
        .select()
        .from(tasks)
        .where(ownTask(userId, id))
        .for("update");
      if (!task) {
        return { error: "This task was deleted somewhere else." };
      }
      const current = getTaskFields(task);
      const conflicts = findConflicts(current, changes, before);
      if (conflicts.length > 0) {
        return { error: describeConflict(conflicts), current };
      }
      // Only together, they say whether everything fits, such as a repetition and a date.
      const parsed = parseTask({ ...current, ...changes });
      if ("error" in parsed) {
        return parsed;
      }
      const { waitsFor, ...input } = parsed;
      await tx
        .update(tasks)
        .set({
          ...edited,
          ...toColumns(userId, input, await findFiles(userId, input, tx)),
          // Starts a new series only if the date or the repetition changed.
          repeatStart: sql`case
          when ${input.repeat}::text is null then null
          when ${tasks.dueDate} = ${input.dueDate}::date and ${tasks.repeat} = ${input.repeat}::text then ${tasks.repeatStart}
          else ${input.dueDate}::date
        end`,
        })
        .where(ownTask(userId, id));
      if (waitsFor && !(await saveWaitsFor(tx, userId, id, waitsFor))) {
        tx.rollback();
      }
      return {};
    })
    .catch((error) => {
      if (error instanceof TransactionRollbackError) {
        return { error: CIRCLE };
      }
      throw error;
    });
}

/** Checks a step of a task, without touching what else may be changing in it. */
export async function setStepDone(
  userId: string,
  id: string,
  stepId: string,
  done: boolean,
): Promise<void> {
  await getDb()
    .update(tasks)
    .set({
      ...edited,
      steps: sql`(
        select coalesce(jsonb_agg(
          case when step ->> 'id' = ${stepId}
            then jsonb_set(step, '{done}', to_jsonb(${done}::boolean))
            else step
          end
          order by place
        ), '[]')
        from jsonb_array_elements(${tasks.steps}) with ordinality as steps (step, place)
      )`,
    })
    .where(ownTask(userId, id));
}

/**
 * Moves open tasks to other dates, or takes their date away. Unlike with a new due
 * date from the form, the next dates of a repeating task stay the same.
 */
export async function moveTasks(
  userId: string,
  moves: TaskMove[],
  db: Transactions = getDb(),
): Promise<void> {
  const dates = new Map(moves.map(({ id, dueDate }) => [id, dueDate]));
  await db.transaction(async (tx) => {
    const moved = await tx
      .select()
      .from(tasks)
      .where(
        and(
          inArray(tasks.id, [...dates.keys()]),
          visibleTo(userId),
          isNull(tasks.completedAt),
        ),
      )
      .orderBy(asc(tasks.id))
      .for("update");
    for (const { id, repeat, repeatStart, dueDate: from } of moved) {
      const dueDate = dates.get(id) ?? null;
      // Without a date there would be nothing to repeat.
      if (repeat && !dueDate) {
        continue;
      }
      await tx
        .update(tasks)
        .set({
          ...edited,
          dueDate,
          // The time stays on another day, but means nothing without one.
          ...(!dueDate && { dueTime: null }),
          repeatStart:
            repeat &&
            from &&
            dueDate &&
            getStartAfterMove(repeat, repeatStart ?? from, from, dueDate),
        })
        .where(eq(tasks.id, id));
    }
  });
}

/**
 * Completes a task. A repeating task is created again for its next date, and that one waits
 * for nothing. Returns the titles of the open tasks that it still waited for.
 */
export async function completeTask(
  userId: string,
  id: string,
  today: string,
  db: Transactions = getDb(),
): Promise<string[]> {
  return db.transaction(async (tx) => {
    const [task] = await tx
      .update(tasks)
      .set({ ...edited, completedAt: new Date() })
      .where(and(ownTask(userId, id), isNull(tasks.completedAt)))
      .returning();
    if (!task) {
      return [];
    }
    const blockers = (await findOpenBlockers(tx, userId, [id])).map(
      ({ title }) => title,
    );
    if (!task.repeat || !task.dueDate) {
      return blockers;
    }
    const { title, notes, listId, pageId, blockId, repeat, dueDate } = task;
    const { projectId, dueTime, priority, statusId, position, steps, files } =
      task;
    const repeatStart = task.repeatStart ?? dueDate;
    await tx
      .insert(tasks)
      .values({
        userId,
        title,
        notes,
        steps: steps.map((step) => ({ ...step, done: false })),
        files,
        listId,
        projectId,
        pageId,
        blockId,
        repeat,
        repeatStart,
        repeatOf: id,
        // Takes the place of this one in "To do".
        position: statusId ? 0 : position,
        // Skips dates that have already passed.
        dueDate: nextDueDate(
          repeat,
          repeatStart,
          dueDate > today ? dueDate : today,
        ),
        dueTime,
        priority,
      })
      .onConflictDoNothing({ target: tasks.repeatOf });
    return blockers;
  });
}

/**
 * Puts a task at a place in any column but "Done", and reopens it if it was
 * completed.
 */
export async function placeTask(
  userId: string,
  { id, column, beforeId }: BoardMove,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    const [task] = await tx.select().from(tasks).where(ownTask(userId, id));
    if (!task) {
      return;
    }
    if (task.completedAt) {
      await reopenTask(userId, id, tx);
    }
    const statusId = await findStatusId(tx, userId, column);
    const others = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(visibleTo(userId), isNull(tasks.completedAt), inStatus(statusId)),
      )
      .orderBy(...boardOrder);
    const order = insertBefore(
      others.map(({ id }) => id),
      id,
      beforeId,
    );
    await tx
      .update(tasks)
      .set({ statusId, ...(statusId !== task.statusId && edited) })
      .where(ownTask(userId, id));
    await saveTaskOrder(tx, userId, order);
  });
}

/**
 * Adds a copy of a task that is still to do, below the task if that is too. It does
 * not repeat, and is not in the page of the task. Returns its ID.
 */
export async function duplicateTask(
  userId: string,
  id: string,
  today: string,
): Promise<string | undefined> {
  return getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    const [task] = await tx.select().from(tasks).where(ownTask(userId, id));
    if (!task) {
      return undefined;
    }
    const { title, notes, listId, projectId, steps, files } = task;
    const { dueDate, dueTime, priority } = task;
    const [copy] = await tx
      .insert(tasks)
      .values({
        userId,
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
      })
      .returning({ id: tasks.id });
    if (getColumn(task) === "todo") {
      const column = await tx
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            visibleTo(userId),
            isNull(tasks.completedAt),
            inStatus(null),
            ne(tasks.id, copy.id),
          ),
        )
        .orderBy(...boardOrder);
      await saveTaskOrder(
        tx,
        userId,
        column.flatMap((task) => (task.id === id ? [id, copy.id] : [task.id])),
      );
    }
    return copy.id;
  });
}

/**
 * Reopens a task and removes the open task its completion created. If that was edited since, it
 * goes to the trash instead, as a task of its own.
 */
export async function reopenTask(
  userId: string,
  id: string,
  db: Transactions = getDb(),
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(tasks)
      .set({ ...edited, completedAt: null })
      .where(ownTask(userId, id));
    const next = and(
      eq(tasks.repeatOf, id),
      eq(tasks.userId, userId),
      isNull(tasks.completedAt),
    );
    await tx
      .update(tasks)
      .set({
        deletedAt: sql`now()`,
        // Completing the task again creates the next one anew, and its block shows that.
        repeatOf: null,
        pageId: null,
        blockId: null,
      })
      .where(
        and(next, gt(tasks.editedAt, tasks.createdAt), isNull(tasks.deletedAt)),
      );
    await tx.delete(tasks).where(next);
  });
}

/** Moves tasks to the trash. */
export async function deleteTasks(
  userId: string,
  ids: string[],
  db: Pick<ReturnType<typeof getDb>, "update"> = getDb(),
): Promise<void> {
  await db
    .update(tasks)
    .set({ deletedAt: new Date() })
    .where(and(inArray(tasks.id, ids), visibleTo(userId)));
}

/**
 * Takes a task out of the trash. If its page does not show it anymore, it leaves the page,
 * which would otherwise take it along when it is deleted. A block that comes back finds it.
 */
export async function restoreTask(userId: string, id: string): Promise<void> {
  await getDb()
    .update(tasks)
    .set({
      deletedAt: null,
      pageId: sql`(
        select page.id from ${pages} as page
        where page.id = ${tasks.pageId}
          and strpos(page.content::text, ${tasks.blockId}::text) > 0
      )`,
    })
    .where(
      and(
        eq(tasks.id, id),
        eq(tasks.userId, userId),
        isNotNull(tasks.deletedAt),
      ),
    );
}
