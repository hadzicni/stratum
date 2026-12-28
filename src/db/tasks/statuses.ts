import { and, asc, eq, isNull, min, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { statuses, tasks, user, type lists } from "@/db/schema";
import { boardOrder, inStatus, saveTaskOrder } from "@/db/tasks/task-order";
import { visibleTo } from "@/db/tasks/visible-tasks";
import {
  getColumns,
  insertBefore,
  isInProgress,
  MAX_STATUSES,
  type Column,
  type ColumnId,
} from "@/lib/tasks/board";

type Db = ReturnType<typeof getDb>;

const statusOrder = [asc(statuses.position), asc(statuses.id)];

/** Lists the columns of the board, from left to right. */
export async function listColumns(userId: string): Promise<Column[]> {
  const rows = await getDb()
    .select({
      todo: {
        title: user.todoTitle,
        limit: user.todoLimit,
        folded: user.todoFolded,
      },
      done: { title: user.doneTitle, folded: user.doneFolded },
      status: {
        id: statuses.id,
        title: statuses.title,
        limit: statuses.limit,
        folded: statuses.folded,
      },
    })
    .from(user)
    .leftJoin(statuses, eq(statuses.userId, user.id))
    .where(eq(user.id, userId))
    .orderBy(...statusOrder);
  return getColumns(
    rows.flatMap(({ status }) => status ?? []),
    rows[0],
  );
}

/** Adds the status that everyone starts with. */
export async function createFirstStatus(userId: string): Promise<void> {
  await getDb()
    .insert(statuses)
    .values({ userId, title: "Doing", position: 1 });
}

/** Two changes to the order of cards, columns or lists at once would mix it up. */
export const lockOrder = (tx: Pick<Db, "select">, userId: string) =>
  tx
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, userId))
    // Adding a task at the same time only needs the user to stay.
    .for("no key update");

const listStatusIds = async (tx: Pick<Db, "select">, userId: string) =>
  (
    await tx
      .select({ id: statuses.id })
      .from(statuses)
      .where(eq(statuses.userId, userId))
      .orderBy(...statusOrder)
  ).map(({ id }) => id);

export const saveOrder = (
  tx: Pick<Db, "execute">,
  table: typeof statuses | typeof lists,
  userId: string,
  order: string[],
) =>
  tx.execute(sql`
    update ${table} set position = ordered.position
    from unnest(${sql.param(order)}::uuid[]) with ordinality as ordered (id, position)
    where ${table.id} = ordered.id and ${table.userId} = ${userId}
  `);

/**
 * Adds a status before another one, or before "Done". Returns its ID, or undefined if
 * there are as many as fit already.
 */
export async function createStatus(
  userId: string,
  title: string,
  beforeId: string | null,
): Promise<string | undefined> {
  return getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    const ids = await listStatusIds(tx, userId);
    if (ids.length >= MAX_STATUSES) {
      return undefined;
    }
    const [{ id }] = await tx
      .insert(statuses)
      .values({ userId, title, position: ids.length + 1 })
      .returning({ id: statuses.id });
    await saveOrder(tx, statuses, userId, insertBefore(ids, id, beforeId));
    return id;
  });
}

/** Changes a status, or "To do" or "Done", which has no limit. */
export async function changeColumn(
  userId: string,
  column: ColumnId,
  changes: Partial<Pick<Column, "title" | "limit" | "folded">>,
): Promise<void> {
  const { title, limit, folded } = changes;
  if (isInProgress(column)) {
    await getDb()
      .update(statuses)
      .set({ title, limit, folded })
      .where(and(eq(statuses.id, column), eq(statuses.userId, userId)));
  } else {
    await getDb()
      .update(user)
      .set(
        column === "todo"
          ? { todoTitle: title, todoLimit: limit, todoFolded: folded }
          : { doneTitle: title, doneFolded: folded },
      )
      .where(eq(user.id, userId));
  }
}

/** Puts a status before another one, or before "Done". */
export async function moveStatus(
  userId: string,
  id: string,
  beforeId: string | null,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await lockOrder(tx, userId);
    const ids = await listStatusIds(tx, userId);
    if (ids.includes(id)) {
      await saveOrder(tx, statuses, userId, insertBefore(ids, id, beforeId));
    }
  });
}

/** The status of a column, or null for "To do", also if the status is gone. */
export async function findStatusId(
  db: Pick<Db, "select">,
  userId: string,
  column: ColumnId,
): Promise<string | null> {
  if (column === "todo") {
    return null;
  }
  const [status] = await db
    .select({ id: statuses.id })
    .from(statuses)
    .where(and(eq(statuses.id, column), eq(statuses.userId, userId)));
  return status?.id ?? null;
}

/** Deletes a status. Its open tasks go to the top of "To do", in their order. */
export async function deleteStatus(
  userId: string,
  id: string,
  db: Pick<ReturnType<typeof getDb>, "transaction"> = getDb(),
): Promise<void> {
  await db.transaction(async (tx) => {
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
    await saveTaskOrder(
      tx,
      userId,
      moved.map(({ id }) => id),
      Math.min(first ?? 0, 0) - moved.length,
    );
  });
}
