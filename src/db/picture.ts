import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { userPictures } from "@/db/schema";

/** The ID of the picture that a user has now. */
export async function getPictureId(userId: string): Promise<string | null> {
  const [picture] = await getDb()
    .select({ id: userPictures.id })
    .from(userPictures)
    .where(eq(userPictures.userId, userId));
  return picture?.id ?? null;
}

/** The picture of a user, if it still is the one with this ID. */
export async function getPicture(
  userId: string,
  id?: string,
): Promise<Uint8Array | null> {
  const [picture] = await getDb()
    .select({ data: userPictures.data })
    .from(userPictures)
    .where(
      and(
        eq(userPictures.userId, userId),
        id === undefined ? undefined : eq(userPictures.id, id),
      ),
    );
  return picture?.data ?? null;
}

/** Takes the place of the picture before. */
export async function savePicture(
  userId: string,
  data: Uint8Array,
): Promise<void> {
  const picture = { id: crypto.randomUUID(), data };
  await getDb()
    .insert(userPictures)
    .values({ userId, ...picture })
    .onConflictDoUpdate({ target: userPictures.userId, set: picture });
}

export async function deletePicture(userId: string): Promise<void> {
  await getDb().delete(userPictures).where(eq(userPictures.userId, userId));
}
