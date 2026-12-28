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
  or,
  sql,
} from "drizzle-orm";

import { getDb } from "@/db";
import { pages, tasks, type Page, type Task } from "@/db/schema";
import { dependencies, type Dependencies } from "@/db/tasks/dependencies";
import { boardOrder, dueOrder } from "@/db/tasks/task-order";
import { visibleTo } from "@/db/tasks/visible-tasks";
import type { DayCounts } from "@/lib/dates/year";
import { toLikePattern } from "@/lib/search";
import { NONE } from "@/lib/tasks/board-filter";

/** A task with the page it was written in, and the tasks it depends on. */
export type ListedTask = Task &
  Dependencies & {
    page: Pick<Page, "id" | "title" | "icon"> | null;
  };

/** With the day it was completed on, if it was. */
export type BoardTask = ListedTask & { completedOn: string | null };

const listedTask = {
  ...getTableColumns(tasks),
  ...dependencies,
  page: { id: pages.id, title: pages.title, icon: pages.icon },
};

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
 * Lists the tasks that contain every word in the title, notes, steps or names of files, ignoring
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
            sql`jsonb_path_query_array(${tasks.notes}, '$.**.text')::text ilike ${pattern}`,
            sql`exists (
              select 1 from jsonb_array_elements(${tasks.steps}) as step
              where step ->> 'title' ilike ${pattern}
            )`,
            sql`exists (
              select 1 from jsonb_array_elements(${tasks.files}) as file
              where file ->> 'name' ilike ${pattern}
            )`,
          );
        }),
      ),
    )
    .orderBy(
      desc(and(...words.map((w) => ilike(tasks.title, toLikePattern(w))))!),
      sql`${tasks.completedAt} is not null`,
      desc(tasks.editedAt),
      asc(tasks.id),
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
): Promise<BoardTask[]> {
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
