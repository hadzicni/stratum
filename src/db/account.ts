import { and, desc, eq, gt, ne, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { session, user } from "@/db/schema";

export async function renameUser(userId: string, name: string): Promise<void> {
  await getDb().update(user).set({ name }).where(eq(user.id, userId));
}

export type SignedInDevice = {
  /** The ID of its session, which gives no access unlike the token. */
  id: string;
  userAgent: string | null;
  usedAt: Date;
};

/** Lists where a user is signed in, the last used first. */
export async function listDevices(userId: string): Promise<SignedInDevice[]> {
  return getDb()
    .select({
      id: session.id,
      userAgent: session.userAgent,
      usedAt: session.updatedAt,
    })
    .from(session)
    .where(and(eq(session.userId, userId), gt(session.expiresAt, sql`now()`)))
    .orderBy(desc(session.updatedAt), desc(session.id));
}

export async function signOutDevice(userId: string, id: string): Promise<void> {
  await getDb()
    .delete(session)
    .where(and(eq(session.id, id), eq(session.userId, userId)));
}

export async function signOutOtherDevices(
  userId: string,
  currentId: string,
): Promise<void> {
  await getDb()
    .delete(session)
    .where(and(eq(session.userId, userId), ne(session.id, currentId)));
}
