import { and, asc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { statuses } from "@/db/schema";
import { getColumns, type Column } from "@/lib/board";

/** Lists the columns of the board, from left to right. */
export async function listColumns(userId: string): Promise<Column[]> {
  return getColumns(
    await getDb()
      .select({ id: statuses.id, title: statuses.title })
      .from(statuses)
      .where(eq(statuses.userId, userId))
      .orderBy(asc(statuses.position), asc(statuses.id)),
  );
}

/** Adds the status that everyone starts with. */
export async function createFirstStatus(userId: string): Promise<void> {
  await getDb()
    .insert(statuses)
    .values({ userId, title: "Doing", position: 1 });
}

/** The status of a column, or null for "To do", also if the status is gone. */
export async function findStatusId(
  db: Pick<ReturnType<typeof getDb>, "select">,
  userId: string,
  column: string,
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
