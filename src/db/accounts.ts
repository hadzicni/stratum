import { and, count, eq, gt, isNull, max, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { account, pages, session, tasks, user } from "@/db/schema";
import { isInTrashedPage } from "@/db/tasks";

// The accounts of everyone, for admins. Nothing else reads across users, and nothing here
// may read what someone wrote.

export type AccountSummary = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isAdmin: boolean;
  blockedAt: Date | null;
  registeredAt: Date;
  /** Null if the user is not signed in anywhere. */
  usedAt: Date | null;
  pages: number;
  tasks: number;
};

/** Lists all accounts, the first one first. */
export async function listAccounts(): Promise<AccountSummary[]> {
  const db = getDb();
  const used = db
    .select({
      userId: session.userId,
      at: max(session.updatedAt).as("used_at"),
    })
    .from(session)
    .where(gt(session.expiresAt, sql`now()`))
    .groupBy(session.userId)
    .as("used");
  const pageCounts = db
    .select({ userId: pages.userId, value: count().as("page_count") })
    .from(pages)
    .where(and(isNull(pages.deletedAt), eq(pages.isFolder, false)))
    .groupBy(pages.userId)
    .as("page_counts");
  const taskCounts = db
    .select({ userId: tasks.userId, value: count().as("task_count") })
    .from(tasks)
    .where(and(isNull(tasks.deletedAt), sql`not ${isInTrashedPage}`))
    .groupBy(tasks.userId)
    .as("task_counts");

  const rows = await db
    .select({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      isAdmin: user.isAdmin,
      blockedAt: user.blockedAt,
      registeredAt: user.createdAt,
      usedAt: used.at,
      pages: pageCounts.value,
      tasks: taskCounts.value,
    })
    .from(user)
    .leftJoin(used, eq(used.userId, user.id))
    .leftJoin(pageCounts, eq(pageCounts.userId, user.id))
    .leftJoin(taskCounts, eq(taskCounts.userId, user.id))
    .orderBy(user.createdAt, user.id);
  return rows.map((row) => ({
    ...row,
    pages: row.pages ?? 0,
    tasks: row.tasks ?? 0,
  }));
}

type Transaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

/**
 * Changes the account of someone else. Returns false if it is gone, or if who asks is not
 * an admin anymore. Since nobody changes their own, there is always an admin left.
 */
async function changeAccount(
  adminId: string,
  id: string,
  change: (tx: Transaction) => Promise<unknown>,
): Promise<boolean> {
  if (adminId === id) {
    return false;
  }
  return getDb().transaction(async (tx) => {
    // Two admins who remove each other at once must come one after the other.
    const admins = await tx
      .select({ id: user.id, blockedAt: user.blockedAt })
      .from(user)
      .where(eq(user.isAdmin, true))
      .orderBy(user.id)
      .for("update");
    if (!admins.some((admin) => admin.id === adminId && !admin.blockedAt)) {
      return false;
    }
    // Also makes a sign-in wait, which then finds the user blocked.
    const [found] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, id))
      .for("update");
    if (!found) {
      return false;
    }
    await change(tx);
    return true;
  });
}

const endSessions = (tx: Transaction, userId: string) =>
  tx.delete(session).where(eq(session.userId, userId));

/** Blocking also signs the user out everywhere. */
export const setBlocked = (adminId: string, id: string, blocked: boolean) =>
  changeAccount(adminId, id, async (tx) => {
    await tx
      .update(user)
      .set({ blockedAt: blocked ? new Date() : null })
      .where(eq(user.id, id));
    if (blocked) {
      await endSessions(tx, id);
    }
  });

export const signOutAccount = (adminId: string, id: string) =>
  changeAccount(adminId, id, (tx) => endSessions(tx, id));

export const makeAdmin = (adminId: string, id: string) =>
  changeAccount(adminId, id, (tx) =>
    tx.update(user).set({ isAdmin: true }).where(eq(user.id, id)),
  );

export const removeAdmin = (adminId: string, id: string) =>
  changeAccount(adminId, id, (tx) =>
    tx.update(user).set({ isAdmin: false }).where(eq(user.id, id)),
  );

/** Replaces the password and signs the user out everywhere. */
export const setPasswordHash = (adminId: string, id: string, hash: string) =>
  changeAccount(adminId, id, async (tx) => {
    await tx
      .update(account)
      .set({ password: hash })
      .where(and(eq(account.userId, id), eq(account.providerId, "credential")));
    await endSessions(tx, id);
  });

/** Deletes an account with everything in it. */
export const deleteAccount = (adminId: string, id: string) =>
  changeAccount(adminId, id, (tx) => tx.delete(user).where(eq(user.id, id)));
