import { and, desc, eq, gt, ne, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { session, user } from "@/db/schema";

export async function renameUser(
  userId: string,
  name: { firstName: string; lastName: string },
): Promise<void> {
  await getDb().update(user).set(name).where(eq(user.id, userId));
}

/** The date of birth of a user, or null if they have not said it. */
export async function getBirthDate(userId: string): Promise<string | null> {
  const [found] = await getDb()
    .select({ birthDate: user.birthDate })
    .from(user)
    .where(eq(user.id, userId));
  return found?.birthDate ?? null;
}

export async function saveBirthDate(
  userId: string,
  birthDate: string | null,
): Promise<void> {
  await getDb().update(user).set({ birthDate }).where(eq(user.id, userId));
}

/** The last version whose news a user has seen, or null for none. */
export async function getSeenRelease(userId: string): Promise<string | null> {
  const [found] = await getDb()
    .select({ seenRelease: user.seenRelease })
    .from(user)
    .where(eq(user.id, userId));
  return found?.seenRelease ?? null;
}

export async function saveSeenRelease(
  userId: string,
  version: string,
): Promise<void> {
  await getDb()
    .update(user)
    .set({ seenRelease: version })
    .where(eq(user.id, userId));
}

export type SignedInDevice = {
  /** The ID of its session, which gives no access unlike the token. */
  id: string;
  userAgent: string | null;
  usedAt: Date;
  signedInAt: Date;
};

/** Lists where a user is signed in, the last used first. */
export async function listDevices(userId: string): Promise<SignedInDevice[]> {
  return getDb()
    .select({
      id: session.id,
      userAgent: session.userAgent,
      usedAt: session.updatedAt,
      signedInAt: session.createdAt,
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
