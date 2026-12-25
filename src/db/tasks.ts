import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  min,
  ne,
  or,
  sql,
  TransactionRollbackError,
  type SQLWrapper,
} from "drizzle-orm";

import { getDb } from "@/db";
import {
  dependencies,
  findOpenBlockers,
  saveWaitsFor,
  type Dependencies,
} from "@/db/dependencies";
import {
  lists,
  pages,
  projects,
  statuses,
  tasks,
  type Page,
  type Task,
} from "@/db/schema";
import { findStatusId, lockOrder } from "@/db/statuses";
import { projectOfPage, visibleProject } from "@/db/visible-projects";
import { visibleTo } from "@/db/visible-tasks";
import { getStartAfterMove, nextDueDate } from "@/lib/dates/repeat";
import type { DayCounts } from "@/lib/dates/year";
import { toLikePattern } from "@/lib/search";
import { getColumn, insertBefore, type BoardMove } from "@/lib/tasks/board";
import { NONE } from "@/lib/tasks/board-filter";
import type { TasksChange, TaskState } from "@/lib/tasks/task-changes";
import type { TaskInput, TaskMove } from "@/lib/tasks/task-input";

/** A task with the page it was written in, and the tasks it depends on. */
export type ListedTask = Task &
  Dependencies & {
    page: Pick<Page, "id" | "title" | "icon"> | null;
  };

const listedTask = {
  ...getTableColumns(tasks),
  ...dependencies,
  page: { id: pages.id, title: pages.title, icon: pages.icon },
};

const taskState = {
  id: tasks.id,
  statusId: tasks.statusId,
  position: tasks.position,
  completedAt: tasks.completedAt,
  dueDate: tasks.dueDate,
  dueTime: tasks.dueTime,
  repeatStart: tasks.repeatStart,
  listId: tasks.listId,
  projectId: tasks.projectId,
  priority: tasks.priority,
};

const ownTask = (userId: string, id: string) =>
  and(eq(tasks.id, id), visibleTo(userId));

// A list of another user is ignored, like one that no longer exists.
const toOwnList = (userId: string, listId: string | null) =>
  listId &&
  sql<string>`(select ${lists.id} from ${lists} where ${lists.id} = ${listId} and ${lists.userId} = ${userId})`;

/**
 * The project of a task: the one whose notes it is written in, or the chosen one. That of
 * another user is ignored.
 */
const toOwnProject = (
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

/** For what changes a task, but not for its place or for the trash. */
const edited = { editedAt: sql`now()` };

const inStatus = (statusId: string | null) =>
  statusId ? eq(tasks.statusId, statusId) : isNull(tasks.statusId);

const toColumns = (
  userId: string,
  { listId, projectId, ...input }: Omit<TaskInput, "waitsFor">,
) => ({
  ...input,
  listId: toOwnList(userId, listId),
  ...(projectId !== undefined && {
    projectId: toOwnProject(userId, projectId),
  }),
});

type Transactions = Pick<ReturnType<typeof getDb>, "transaction">;

// What has no date or time comes after what has one.
const byTime = [asc(tasks.dueDate), asc(tasks.dueTime)];
const byAge = [asc(tasks.createdAt), asc(tasks.id)];

// `applyMoves()` sorts the same.
const dueOrder = [...byTime, desc(tasks.priority), ...byAge];

// Tasks nobody has moved yet share a position, and are sorted by date. A priority moves
// none of them, since the order of the board is the user's own.
const boardOrder = [asc(tasks.position), ...byTime, ...byAge];

const completionDay = (timeZone: string) =>
  sql<
    string | null
  >`to_char(${tasks.completedAt} at time zone ${timeZone}, 'YYYY-MM-DD')`;

/**
 * Whether a task was completed on some days. Unlike `completionDay()`, it compares the
 * column itself, so that the index is used.
 */
const completedFrom = (from: string, timeZone: string) =>
  sql`${tasks.completedAt} >= ${from}::date::timestamp at time zone ${timeZone}`;
const completedUntil = (to: string, timeZone: string) =>
  sql`${tasks.completedAt} < (${to}::date + 1)::timestamp at time zone ${timeZone}`;

/**
 * Lists the open tasks due from `from` to `to`, followed by the tasks completed on
 * these days. If `today` is one of them, open tasks from before are included. Tasks
 * without a date never are. `today` is the current calendar date in `timeZone`.
 */
export async function listTasksOfDays(
  userId: string,
  { from, to }: { from: string; to: string },
  today: string,
  timeZone: string,
): Promise<(ListedTask & { completedOn: string | null })[]> {
  const includesToday = from <= today && today <= to;
  return getDb()
    .select({ ...listedTask, completedOn: completionDay(timeZone) })
    .from(tasks)
    .leftJoin(pages, eq(pages.id, tasks.pageId))
    .where(
      and(
        visibleTo(userId),
        or(
          and(
            isNull(tasks.completedAt),
            includesToday ? undefined : gte(tasks.dueDate, from),
            lte(tasks.dueDate, to),
          ),
          and(
            isNotNull(tasks.dueDate),
            completedFrom(from, timeZone),
            completedUntil(to, timeZone),
          ),
        ),
      ),
    )
    .orderBy(sql`${tasks.completedAt} is not null`, ...dueOrder);
}

/**
 * Counts the tasks of each day from `from` to `to`, without empty days: the same ones that
 * `listTasksOfDays()` lists. What is left over from before counts for `today`.
 */
export async function countTasksByDay(
  userId: string,
  { from, to }: { from: string; to: string },
  today: string,
  timeZone: string,
): Promise<Map<string, DayCounts>> {
  const includesToday = from <= today && today <= to;
  const dueDay = sql<string>`case when ${tasks.dueDate} < ${from} then ${today}::date else ${tasks.dueDate} end`;
  const doneDay = sql<string>`${completionDay(timeZone)}`;
  const [open, done] = await Promise.all([
    getDb()
      .select({ day: dueDay, count: count() })
      .from(tasks)
      .where(
        and(
          visibleTo(userId),
          isNull(tasks.completedAt),
          includesToday ? undefined : gte(tasks.dueDate, from),
          lte(tasks.dueDate, to),
        ),
      )
      .groupBy(sql`1`),
    getDb()
      .select({ day: doneDay, count: count() })
      .from(tasks)
      .where(
        and(
          visibleTo(userId),
          isNotNull(tasks.dueDate),
          completedFrom(from, timeZone),
          completedUntil(to, timeZone),
        ),
      )
      .groupBy(sql`1`),
  ]);
  const counts = new Map<string, DayCounts>();
  for (const { day, count } of open) {
    counts.set(day, { open: count, done: 0 });
  }
  for (const { day, count } of done) {
    counts.set(day, { open: counts.get(day)?.open ?? 0, done: count });
  }
  return counts;
}

/** Counts the open tasks due after a date, with the first of their dates. */
export async function countTasksAfter(
  userId: string,
  date: string,
): Promise<{ count: number; next: string | null }> {
  const [result] = await getDb()
    .select({ count: count(), next: min(tasks.dueDate) })
    .from(tasks)
    .where(
      and(
        visibleTo(userId),
        isNull(tasks.completedAt),
        gt(tasks.dueDate, date),
      ),
    );
  return result;
}

/** Lists the tasks with some IDs. */
export async function listTasks(
  userId: string,
  ids: string[],
): Promise<ListedTask[]> {
  return ids.length === 0
    ? []
    : getDb()
        .select(listedTask)
        .from(tasks)
        .leftJoin(pages, eq(pages.id, tasks.pageId))
        .where(and(visibleTo(userId), inArray(tasks.id, ids)));
}

/** Lists all tasks, in the order of the board. */
export async function listAllTasks(
  userId: string,
): Promise<(Task & Dependencies)[]> {
  return getDb()
    .select({ ...getTableColumns(tasks), ...dependencies })
    .from(tasks)
    .where(visibleTo(userId))
    .orderBy(...boardOrder);
}

export async function countTasks(userId: string): Promise<number> {
  return getDb().$count(tasks, visibleTo(userId));
}

/** Lists the open tasks due until a date, also those from long ago. */
export async function listOpenTasksUntil(
  userId: string,
  date: string,
): Promise<ListedTask[]> {
  return getDb()
    .select(listedTask)
    .from(tasks)
    .leftJoin(pages, eq(pages.id, tasks.pageId))
    .where(
      and(
        visibleTo(userId),
        isNull(tasks.completedAt),
        lte(tasks.dueDate, date),
      ),
    )
    .orderBy(...dueOrder);
}

/** Lists all tasks completed on some days, with or without a date, first one first. */
export async function listCompletedTasksOfDays(
  userId: string,
  { from, to }: { from: string; to: string },
  timeZone: string,
): Promise<(ListedTask & { completedOn: string })[]> {
  return getDb()
    .select({
      ...listedTask,
      completedOn: sql<string>`${completionDay(timeZone)}`,
    })
    .from(tasks)
    .leftJoin(pages, eq(pages.id, tasks.pageId))
    .where(
      and(
        visibleTo(userId),
        completedFrom(from, timeZone),
        completedUntil(to, timeZone),
      ),
    )
    .orderBy(asc(tasks.completedAt), asc(tasks.id));
}

/** Whether a task is in one of some lists, or in none for `NONE`. */
const inLists = (listIds: string[]) =>
  listIds.length === 0
    ? undefined
    : or(
        inArray(
          tasks.listId,
          listIds.filter((id) => id !== NONE),
        ),
        listIds.includes(NONE) ? isNull(tasks.listId) : undefined,
      );

/**
 * Lists the tasks completed last, latest first, with their completion day. Without
 * `listIds`, those of all lists.
 */
export async function listCompletedTasks(
  userId: string,
  timeZone: string,
  limit: number,
  listIds: string[] = [],
): Promise<(ListedTask & { completedOn: string })[]> {
  return getDb()
    .select({
      ...listedTask,
      completedOn: sql<string>`${completionDay(timeZone)}`,
    })
    .from(tasks)
    .leftJoin(pages, eq(pages.id, tasks.pageId))
    .where(
      and(visibleTo(userId), isNotNull(tasks.completedAt), inLists(listIds)),
    )
    .orderBy(desc(tasks.completedAt), asc(tasks.id))
    .limit(limit);
}

/** Counts the tasks completed on each day since `from`, without empty days. */
export async function countCompletedByDay(
  userId: string,
  from: string,
  timeZone: string,
  listIds: string[] = [],
): Promise<Map<string, number>> {
  const day = sql<string>`${completionDay(timeZone)}`;
  const rows = await getDb()
    .select({ day, count: count() })
    .from(tasks)
    .where(
      and(visibleTo(userId), completedFrom(from, timeZone), inLists(listIds)),
    )
    .groupBy(sql`1`);
  return new Map(rows.map(({ day, count }) => [day, count]));
}

/**
 * Lists the tasks that contain every word in the title, notes or steps, ignoring
 * case.
 * Open tasks come first, then completed ones with their completion day.
 */
export async function searchTasks(
  userId: string,
  words: string[],
  timeZone: string,
  limit: number,
): Promise<(ListedTask & { completedOn: string | null })[]> {
  if (words.length === 0) {
    return [];
  }
  return getDb()
    .select({
      ...listedTask,
      completedOn: completionDay(timeZone),
    })
    .from(tasks)
    .leftJoin(pages, eq(pages.id, tasks.pageId))
    .where(
      and(
        visibleTo(userId),
        ...words.map((word) => {
          const pattern = toLikePattern(word);
          return or(
            ilike(tasks.title, pattern),
            ilike(tasks.notes, pattern),
            sql`exists (
              select 1 from jsonb_array_elements(${tasks.steps}) as step
              where step ->> 'title' ilike ${pattern}
            )`,
          );
        }),
      ),
    )
    .orderBy(
      sql`${tasks.completedAt} is not null`,
      desc(tasks.completedAt),
      ...dueOrder,
    )
    .limit(limit);
}

/** Counts the tasks of each project, without those that have none. */
export async function countTasksByProject(
  userId: string,
): Promise<Map<string, DayCounts>> {
  const rows = await getDb()
    .select({
      id: sql<string>`${tasks.projectId}`,
      open: sql<number>`count(*) filter (where ${tasks.completedAt} is null)::int`,
      done: count(tasks.completedAt),
    })
    .from(tasks)
    .where(and(visibleTo(userId), isNotNull(tasks.projectId)))
    .groupBy(tasks.projectId);
  return new Map(rows.map(({ id, open, done }) => [id, { open, done }]));
}

/**
 * Lists the tasks on the board, of one list, of one project or of all: those completed
 * since `doneSince`, latest first, then the open ones in their order.
 */
export async function listBoardTasks(
  userId: string,
  { listId, projectId }: { listId?: string; projectId?: string },
  doneSince: string,
  timeZone: string,
): Promise<(ListedTask & { completedOn: string | null })[]> {
  return getDb()
    .select({ ...listedTask, completedOn: completionDay(timeZone) })
    .from(tasks)
    .leftJoin(pages, eq(pages.id, tasks.pageId))
    .where(
      and(
        visibleTo(userId),
        listId ? eq(tasks.listId, listId) : undefined,
        projectId ? eq(tasks.projectId, projectId) : undefined,
        or(isNull(tasks.completedAt), completedFrom(doneSince, timeZone)),
      ),
    )
    .orderBy(sql`${tasks.completedAt} desc nulls last`, ...boardOrder);
}

/** Creates a task, for the given block if it is written in a page. */
export async function createTask(
  userId: string,
  input: TaskInput,
  block?: { pageId: string; blockId: string },
): Promise<Task> {
  const [task] = await getDb()
    .insert(tasks)
    .values({
      userId,
      ...toColumns(userId, input),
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

/**
 * Changes a task. Returns false, without changing anything, if tasks would wait for each
 * other in a circle then.
 */
export async function updateTask(
  userId: string,
  id: string,
  { waitsFor, ...input }: TaskInput,
): Promise<boolean> {
  return getDb()
    .transaction(async (tx) => {
      if (waitsFor) {
        await lockOrder(tx, userId);
      }
      const updated = await tx
        .update(tasks)
        .set({
          ...edited,
          ...toColumns(userId, input),
          // Starts a new series only if the date or the repetition changed.
          repeatStart: sql`case
          when ${input.repeat}::text is null then null
          when ${tasks.dueDate} = ${input.dueDate}::date and ${tasks.repeat} = ${input.repeat}::text then ${tasks.repeatStart}
          else ${input.dueDate}::date
        end`,
        })
        .where(ownTask(userId, id))
        .returning({ id: tasks.id });
      if (updated.length === 0 || !waitsFor) {
        return true;
      }
      const saved = await saveWaitsFor(tx, userId, id, waitsFor);
      return saved || tx.rollback();
    })
    .catch((error) => {
      if (error instanceof TransactionRollbackError) {
        return false;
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
    const { projectId, dueTime, priority, statusId, position, steps } = task;
    const repeatStart = task.repeatStart ?? dueDate;
    await tx
      .insert(tasks)
      .values({
        userId,
        title,
        notes,
        steps: steps.map((step) => ({ ...step, done: false })),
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
    await saveOrder(tx, userId, order);
  });
}

/** Deletes a status. Its open tasks go to the top of "To do", in their order. */
export async function deleteStatus(userId: string, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    if (!(await findStatusId(tx, userId, id))) {
      return;
    }
    const isOpen = and(visibleTo(userId), isNull(tasks.completedAt));
    const moved = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(isOpen, inStatus(id)))
      .orderBy(...boardOrder);
    const [{ first }] = await tx
      .select({ first: min(tasks.position) })
      .from(tasks)
      .where(and(isOpen, inStatus(null)));
    // Also those that are done or in the trash.
    await tx
      .update(tasks)
      .set({ statusId: null })
      .where(and(eq(tasks.userId, userId), inStatus(id)));
    await tx.delete(statuses).where(eq(statuses.id, id));
    await saveOrder(
      tx,
      userId,
      moved.map(({ id }) => id),
      Math.min(first ?? 0, 0) - moved.length,
    );
  });
}

/** Counts from 1 unless told otherwise, so that new tasks come first. */
const saveOrder = (
  tx: Pick<ReturnType<typeof getDb>, "execute">,
  userId: string,
  order: string[],
  from = 1,
) =>
  tx.execute(sql`
    update tasks set position = ordered.position + ${from - 1}::int
    from unnest(${sql.param(order)}::uuid[]) with ordinality as ordered (id, position)
    where tasks.id = ordered.id and tasks.user_id = ${userId}
  `);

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
    const { title, notes, listId, projectId, steps } = task;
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
      await saveOrder(
        tx,
        userId,
        column.flatMap((task) => (task.id === id ? [id, copy.id] : [task.id])),
      );
    }
    return copy.id;
  });
}

/** Reopens a task and removes the open task its completion created. */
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

/**
 * Changes several tasks in the same way and returns how those that did change were
 * before, for `restoreTasks`. On the board, they come first in their new column. With
 * them come the IDs of those that got done although they still wait for others.
 */
export async function changeTasks(
  userId: string,
  ids: string[],
  change: TasksChange,
  today: string,
): Promise<{ before: TaskState[]; waitingIds: string[] }> {
  return getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    const statusId =
      "column" in change && change.column !== "done"
        ? await findStatusId(tx, userId, change.column)
        : null;
    const found = await tx
      .select({
        ...taskState,
        repeat: tasks.repeat,
        pageProjectId: projectOfPage(sql`tasks.page_id`),
      })
      .from(tasks)
      .where(and(inArray(tasks.id, ids), visibleTo(userId)))
      .orderBy(asc(tasks.id))
      .for("update");
    const changed = found.filter((task) => {
      if ("column" in change) {
        return (
          getColumn(task) !==
          (change.column === "done" ? "done" : (statusId ?? "todo"))
        );
      }
      if ("dueDate" in change) {
        return (
          !task.completedAt &&
          task.dueDate !== change.dueDate &&
          // Without a date there would be nothing to repeat.
          (change.dueDate !== null || !task.repeat)
        );
      }
      if ("priority" in change) {
        return task.priority !== change.priority;
      }
      if ("projectId" in change) {
        // One in the notes of a project belongs to that.
        return !task.pageProjectId && task.projectId !== change.projectId;
      }
      return !("listId" in change) || task.listId !== change.listId;
    });
    const changedIds = changed.map(({ id }) => id);

    if ("deleted" in change) {
      await deleteTasks(userId, changedIds, tx);
    } else if ("dueDate" in change) {
      const { dueDate } = change;
      await moveTasks(
        userId,
        changedIds.map((id) => ({ id, dueDate })),
        tx,
      );
    } else if ("listId" in change) {
      await tx
        .update(tasks)
        .set({ ...edited, listId: toOwnList(userId, change.listId) })
        .where(inArray(tasks.id, changedIds));
    } else if ("projectId" in change) {
      await tx
        .update(tasks)
        .set({ ...edited, projectId: toOwnProject(userId, change.projectId) })
        .where(inArray(tasks.id, changedIds));
    } else if ("priority" in change) {
      await tx
        .update(tasks)
        .set({ ...edited, priority: change.priority })
        .where(inArray(tasks.id, changedIds));
    } else if (change.column === "done") {
      for (const id of changedIds) {
        await completeTask(userId, id, today, tx);
      }
    } else {
      for (const { id, completedAt } of changed) {
        if (completedAt) {
          await reopenTask(userId, id, tx);
        }
      }
      const [{ first }] = await tx
        .select({ first: min(tasks.position) })
        .from(tasks)
        .where(
          and(visibleTo(userId), isNull(tasks.completedAt), inStatus(statusId)),
        );
      // Above the others, which keep their places so that this can be undone, and in
      // the order in which the board had them.
      const top = Math.min(first ?? 0, 0) - changedIds.length;
      await tx
        .update(tasks)
        .set({ ...edited, statusId })
        .where(inArray(tasks.id, changedIds));
      await saveOrder(
        tx,
        userId,
        ids.filter((id) => changedIds.includes(id)),
        top,
      );
    }
    // Only now, since those that got done together do not wait for each other anymore.
    const blockers =
      "column" in change && change.column === "done"
        ? await findOpenBlockers(tx, userId, changedIds)
        : [];
    const before = found
      .filter(({ id }) => changedIds.includes(id))
      .map(({ id, statusId, position, completedAt, ...task }) => ({
        id,
        statusId,
        position,
        completedAt,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        repeatStart: task.repeatStart,
        listId: task.listId,
        projectId: task.projectId,
        priority: task.priority,
      }));
    return {
      before,
      waitingIds: [...new Set(blockers.map(({ taskId }) => taskId))],
    };
  });
}

/** Undoes `changeTasks`, also with the next tasks of those that repeat. */
export async function restoreTasks(
  userId: string,
  states: TaskState[],
  today: string,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    for (const { id, dueDate, dueTime, statusId, ...state } of states) {
      const { listId, projectId, position } = state;
      const ownStatusId = await findStatusId(tx, userId, statusId ?? "todo");
      const own = and(eq(tasks.id, id), eq(tasks.userId, userId));
      const [task] = await tx
        .update(tasks)
        // The place is what a next task takes over.
        .set({ deletedAt: null, statusId: ownStatusId, position })
        .where(own)
        .returning();
      if (task?.completedAt && !state.completedAt) {
        await reopenTask(userId, id, tx);
      } else if (task && !task.completedAt && state.completedAt) {
        await completeTask(userId, id, today, tx);
      }
      await tx
        .update(tasks)
        .set({
          ...state,
          // It may repeat by now, which needs a date.
          ...(dueDate || !task?.repeat ? { dueDate, dueTime } : {}),
          listId: toOwnList(userId, listId),
          projectId: toOwnProject(userId, projectId),
        })
        .where(own);
    }
  });
}
