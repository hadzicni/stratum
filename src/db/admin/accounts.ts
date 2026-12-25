import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  max,
  notExists,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { getDb } from "@/db";
import { logAdminAction } from "@/db/admin/admin-log";
import { account, pages, session, tasks, user } from "@/db/schema";
import { isInTrashedPage } from "@/db/tasks/visible-tasks";
import {
  ACCOUNTS_PER_PAGE,
  type AccountQuery,
} from "@/lib/admin/account-query";
import type { AdminAction } from "@/lib/admin/admin-actions";
import { getSearchWords, toLikePattern } from "@/lib/search";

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

/** The sessions that have not ended. */
const isValid = gt(session.expiresAt, sql`now()`);

/** When each user who is signed in was last here. */
const listUsed = () =>
  getDb()
    .select({
      userId: session.userId,
      at: max(session.updatedAt).as("used_at"),
    })
    .from(session)
    .where(isValid)
    .groupBy(session.userId)
    .as("used");

/**
 * Lists one page of the accounts, and says how many there are on all of them. After the
 * last page, it is the last one again.
 */
export async function listAccounts({
  text = "",
  show = "all",
  order = "newest",
  page = 1,
}: Partial<AccountQuery> = {}): Promise<{
  accounts: AccountSummary[];
  total: number;
  page: number;
}> {
  const db = getDb();
  const used = listUsed();
  const listed = and(
    ...getSearchWords(text).map((word) => {
      const pattern = toLikePattern(word);
      return or(
        ilike(user.firstName, pattern),
        ilike(user.lastName, pattern),
        ilike(user.email, pattern),
      );
    }),
    {
      all: undefined,
      admins: eq(user.isAdmin, true),
      blocked: isNotNull(user.blockedAt),
      "signed-out": notExists(
        db
          .select({ id: session.id })
          .from(session)
          .where(and(eq(session.userId, user.id), isValid)),
      ),
    }[show],
  );

  const total = await db.$count(user, listed);
  const lastPage = Math.max(Math.ceil(total / ACCOUNTS_PER_PAGE), 1);
  const shownPage = Math.min(page, lastPage);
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
    })
    .from(user)
    .leftJoin(used, eq(used.userId, user.id))
    .where(listed)
    .orderBy(
      ...{
        newest: [],
        used: [sql`${used.at} desc nulls last`],
        name: [sql`lower(${user.firstName})`, sql`lower(${user.lastName})`],
      }[order],
      desc(user.createdAt),
      user.id,
    )
    .limit(ACCOUNTS_PER_PAGE)
    .offset((shownPage - 1) * ACCOUNTS_PER_PAGE);

  const contents = await countContents(rows.map(({ id }) => id));
  return {
    accounts: rows.map((row) => ({ ...row, ...contents(row.id) })),
    total,
    page: shownPage,
  };
}

/** Counts the pages and tasks of some users, since those of all take long. */
async function countContents(userIds: string[]) {
  const db = getDb();
  const [pageCounts, taskCounts] = await Promise.all([
    db
      .select({ userId: pages.userId, value: count() })
      .from(pages)
      .where(
        and(
          inArray(pages.userId, userIds),
          isNull(pages.deletedAt),
          eq(pages.isFolder, false),
        ),
      )
      .groupBy(pages.userId),
    db
      .select({ userId: tasks.userId, value: count() })
      .from(tasks)
      .where(
        and(
          inArray(tasks.userId, userIds),
          isNull(tasks.deletedAt),
          sql`not ${isInTrashedPage}`,
        ),
      )
      .groupBy(tasks.userId),
  ]);
  const find = (counts: typeof pageCounts, id: string) =>
    counts.find(({ userId }) => userId === id)?.value ?? 0;
  return (id: string) => ({
    pages: find(pageCounts, id),
    tasks: find(taskCounts, id),
  });
}

export type AccountCounts = {
  total: number;
  admins: number;
  blocked: number;
  /** Registered in the last 30 days. */
  registered: number;
  /** Used in the last 30 days, and still signed in. */
  used: number;
};

/** Counts the accounts, for an overview. */
export async function countAccounts(): Promise<AccountCounts> {
  const db = getDb();
  const recently = sql`now() - interval '30 days'`;
  const [[counts], [{ used }]] = await Promise.all([
    db
      .select({
        total: count(),
        admins: countWhere(eq(user.isAdmin, true)),
        blocked: countWhere(isNotNull(user.blockedAt)),
        registered: countWhere(gt(user.createdAt, recently)),
      })
      .from(user),
    db
      .select({ used: countDistinct(session.userId) })
      .from(session)
      .where(and(isValid, gt(session.updatedAt, recently))),
  ]);
  return { ...counts, used };
}

const countWhere = (condition: SQL) =>
  sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

type Transaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

/**
 * Changes the account of someone else, and writes it down. Returns false if it is gone, or
 * if who asks is not an admin anymore. Since nobody changes their own, there is always an
 * admin left.
 */
async function changeAccount(
  adminId: string,
  id: string,
  action: AdminAction,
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
      .select({ email: user.email })
      .from(user)
      .where(eq(user.id, id))
      .for("update");
    if (!found) {
      return false;
    }
    await change(tx);
    await logAdminAction(tx, {
      action,
      adminId,
      ...(action === "account-deleted" ? found : { userId: id }),
    });
    return true;
  });
}

const endSessions = (tx: Transaction, userId: string) =>
  tx.delete(session).where(eq(session.userId, userId));

/** Blocking also signs the user out everywhere. */
export const setBlocked = (adminId: string, id: string, blocked: boolean) =>
  changeAccount(adminId, id, blocked ? "blocked" : "unblocked", async (tx) => {
    await tx
      .update(user)
      .set({ blockedAt: blocked ? new Date() : null })
      .where(eq(user.id, id));
    if (blocked) {
      await endSessions(tx, id);
    }
  });

export const signOutAccount = (adminId: string, id: string) =>
  changeAccount(adminId, id, "signed-out", (tx) => endSessions(tx, id));

export const makeAdmin = (adminId: string, id: string) =>
  changeAccount(adminId, id, "admin-made", (tx) =>
    tx.update(user).set({ isAdmin: true }).where(eq(user.id, id)),
  );

export const removeAdmin = (adminId: string, id: string) =>
  changeAccount(adminId, id, "admin-removed", (tx) =>
    tx.update(user).set({ isAdmin: false }).where(eq(user.id, id)),
  );

/** Replaces the password and signs the user out everywhere. */
export const setPasswordHash = (adminId: string, id: string, hash: string) =>
  changeAccount(adminId, id, "password-set", async (tx) => {
    await tx
      .update(account)
      .set({ password: hash })
      .where(and(eq(account.userId, id), eq(account.providerId, "credential")));
    await endSessions(tx, id);
  });

/** Deletes an account with everything in it. */
export const deleteAccount = (adminId: string, id: string) =>
  changeAccount(adminId, id, "account-deleted", (tx) =>
    tx.delete(user).where(eq(user.id, id)),
  );
