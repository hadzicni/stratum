import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  notInArray,
  sql,
} from "drizzle-orm";

import { getDb } from "@/db";
import { pages, taskDependencies, tasks, type Task } from "@/db/schema";
import { visibleTo } from "@/db/tasks/visible-tasks";
import { toLikePattern } from "@/lib/search";

type Db = Pick<
  ReturnType<typeof getDb>,
  "select" | "insert" | "delete" | "execute"
>;

/** A task on the other side of a dependency. */
export type RelatedTask = { id: string; title: string; done: boolean };

export type Dependencies = {
  /** The tasks that come first, also those that are done. */
  waitsFor: RelatedTask[];
  /** The tasks that wait for this one. */
  neededFor: RelatedTask[];
};

// What is in the trash holds nothing up. The dependency stays for when it comes back.
const isPresent = sql`other.deleted_at is null and not exists (
  select 1 from ${pages} as other_page
  where other_page.id = other.page_id and other_page.deleted_at is not null
)`;

const listRelated = (
  own: "task_id" | "waits_for_id",
  related: "task_id" | "waits_for_id",
) => sql<RelatedTask[]>`(
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', other.id, 'title', other.title, 'done', other.completed_at is not null
    ) order by dependency.created_at, other.created_at, other.id
  ), '[]')
  from ${taskDependencies} as dependency
  join ${tasks} as other on other.id = dependency.${sql.raw(related)}
  where dependency.${sql.raw(own)} = tasks.id and ${isPresent}
)`;

/** Columns for a query of `tasks`. */
export const dependencies = {
  waitsFor: listRelated("task_id", "waits_for_id"),
  neededFor: listRelated("waits_for_id", "task_id"),
};

/** The tasks that some tasks wait for, step by step until nothing is left. */
const reach = (
  ids: string[],
  from: "task_id" | "waits_for_id",
  to: "task_id" | "waits_for_id",
) => sql`(
  with recursive reached (id) as (
    select unnest(${sql.param(ids)}::uuid[])
    union
    select dependency.${sql.raw(to)}
    from reached
    join ${taskDependencies} as dependency on dependency.${sql.raw(from)} = reached.id
  )
  select id from reached
)`;

/**
 * Sets what a task waits for, and leaves out what the user cannot see. Returns false,
 * without a change, if tasks would wait for each other in a circle. That also counts for
 * those that are done or in the trash, since they may come back.
 *
 * The caller locks the user with `lockOrder()` first. Otherwise, two changes at once could
 * close a circle together.
 */
export async function saveWaitsFor(
  tx: Db,
  userId: string,
  taskId: string,
  ids: string[],
): Promise<boolean> {
  const visible = tx
    .select({ id: tasks.id })
    .from(tasks)
    .where(visibleTo(userId));
  const found = (
    await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(visibleTo(userId), inArray(tasks.id, ids)))
  ).map(({ id }) => id);

  const { rows } = await tx.execute(
    sql`select ${taskId}::uuid in ${reach(found, "task_id", "waits_for_id")} as circle`,
  );
  if (rows[0].circle) {
    return false;
  }
  await tx.delete(taskDependencies).where(
    and(
      eq(taskDependencies.userId, userId),
      eq(taskDependencies.taskId, taskId),
      notInArray(taskDependencies.waitsForId, found),
      // The user could not see the others, so they did not remove them.
      inArray(taskDependencies.waitsForId, visible),
    ),
  );
  if (found.length > 0) {
    await tx
      .insert(taskDependencies)
      .values(found.map((waitsForId) => ({ userId, taskId, waitsForId })))
      .onConflictDoNothing();
  }
  return true;
}

/** The open tasks that some tasks still wait for. */
export async function findOpenBlockers(
  db: Pick<Db, "select">,
  userId: string,
  ids: string[],
): Promise<{ taskId: string; title: string }[]> {
  if (ids.length === 0) {
    return [];
  }
  return db
    .select({ taskId: taskDependencies.taskId, title: tasks.title })
    .from(taskDependencies)
    .innerJoin(tasks, eq(tasks.id, taskDependencies.waitsForId))
    .where(
      and(
        visibleTo(userId),
        inArray(taskDependencies.taskId, ids),
        isNull(tasks.completedAt),
      ),
    )
    .orderBy(taskDependencies.createdAt, tasks.id);
}

/**
 * Finds open tasks that a task could wait for: not itself, and none that already waits for
 * it. Without words, these are the ones changed last. Those of its project come first.
 */
export async function findPossibleBlockers(
  userId: string,
  taskId: string,
  words: string[],
  limit: number,
): Promise<Pick<Task, "id" | "title" | "dueDate" | "statusId">[]> {
  return getDb()
    .select({
      id: tasks.id,
      title: tasks.title,
      dueDate: tasks.dueDate,
      statusId: tasks.statusId,
    })
    .from(tasks)
    .where(
      and(
        visibleTo(userId),
        isNull(tasks.completedAt),
        // Including itself.
        sql`${tasks.id} not in ${reach([taskId], "waits_for_id", "task_id")}`,
        ...words.map((word) => ilike(tasks.title, toLikePattern(word))),
      ),
    )
    .orderBy(
      sql`${tasks.projectId} is not distinct from (
        select own.project_id from ${tasks} as own
        where own.id = ${taskId} and own.user_id = ${userId}
      ) desc`,
      desc(tasks.editedAt),
      tasks.id,
    )
    .limit(limit);
}
