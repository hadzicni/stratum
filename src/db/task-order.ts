import { asc, desc, eq, isNull, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { tasks } from "@/db/schema";

export const inStatus = (statusId: string | null) =>
  statusId ? eq(tasks.statusId, statusId) : isNull(tasks.statusId);

// What has no date or time comes after what has one.
const byTime = [asc(tasks.dueDate), asc(tasks.dueTime)];
const byAge = [asc(tasks.createdAt), asc(tasks.id)];

// `applyMoves()` sorts the same.
export const dueOrder = [...byTime, desc(tasks.priority), ...byAge];

// Tasks nobody has moved yet share a position, and are sorted by date. A priority moves
// none of them, since the order of the board is the user's own.
export const boardOrder = [asc(tasks.position), ...byTime, ...byAge];

/** Counts from 1 unless told otherwise, so that new tasks come first. */
export const saveTaskOrder = (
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
