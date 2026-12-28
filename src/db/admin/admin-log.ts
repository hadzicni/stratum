import { desc, eq, lt, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { getDb } from "@/db";
import { adminLog, user } from "@/db/schema";
import type { AdminAction, LoggedAction } from "@/lib/admin/admin-actions";

export const LOG_PER_PAGE = 50;

type Database = Pick<ReturnType<typeof getDb>, "insert">;

/** Forgets what is older than a year. Returns how much that was. */
export async function deleteOldLog(): Promise<number> {
  const { rowCount } = await getDb()
    .delete(adminLog)
    .where(lt(adminLog.at, sql`now() - interval '1 year'`));
  return rowCount ?? 0;
}

/** Writes down what an admin did. */
export async function logAdminAction(
  db: Database,
  entry: {
    action: AdminAction;
    adminId: string | null;
    userId?: string;
    email?: string;
  },
): Promise<void> {
  await db.insert(adminLog).values(entry);
}

export type LogEntry = LoggedAction & { id: string; at: Date };

/**
 * Lists one page of what admins did, the last first, and says how much there is on all of
 * them. After the last page, it is the last one again.
 */
export async function listAdminLog(
  page = 1,
  perPage = LOG_PER_PAGE,
): Promise<{ entries: LogEntry[]; total: number; page: number }> {
  const db = getDb();
  const admin = alias(user, "admin");
  const total = await db.$count(adminLog);
  const shownPage = Math.min(page, Math.max(Math.ceil(total / perPage), 1));
  const nameOf = (table: typeof user | typeof admin) =>
    sql<string | null>`${table.firstName} || ' ' || ${table.lastName}`;
  const rows = await db
    .select({
      id: adminLog.id,
      at: adminLog.at,
      action: adminLog.action,
      admin: nameOf(admin),
      subject: sql<string | null>`coalesce(${nameOf(user)}, ${adminLog.email})`,
    })
    .from(adminLog)
    .leftJoin(admin, eq(admin.id, adminLog.adminId))
    .leftJoin(user, eq(user.id, adminLog.userId))
    .orderBy(desc(adminLog.at), adminLog.id)
    .limit(perPage)
    .offset((shownPage - 1) * perPage);
  return {
    entries: rows.map((row) => ({
      ...row,
      action: row.action as AdminAction,
    })),
    total,
    page: shownPage,
  };
}
