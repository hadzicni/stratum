import { and, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { files } from "@/db/schema";
import { lockOrder } from "@/db/tasks/statuses";
import {
  getImageType,
  MAX_ACCOUNT_BYTES,
  type StoredFile,
} from "@/lib/files/files";

/** How long a file stays after the last page or task that had it, for "Undo" and other tabs. */
export const KEPT_FOR_DAYS = 7;

const size = sql<number>`octet_length(${files.data})`;

const columns = {
  id: files.id,
  name: files.name,
  type: files.type,
  size,
};

const ownFile = (userId: string, id: string) =>
  and(eq(files.id, id), eq(files.userId, userId));

/** The size of all files of a user in bytes, also of those that no page has anymore. */
export async function getUsedBytes(
  userId: string,
  db: Pick<ReturnType<typeof getDb>, "select"> = getDb(),
): Promise<number> {
  const [{ used }] = await db
    .select({ used: sql<string>`coalesce(sum(${size}), 0)` })
    .from(files)
    .where(eq(files.userId, userId));
  return Number(used);
}

/** Stores a file, or returns null if the account has no room for it. */
export async function addFile(
  userId: string,
  { name, data }: { name: string; data: Uint8Array },
): Promise<StoredFile | null> {
  return getDb().transaction(async (tx) => {
    // Several at once could take more room than there is otherwise.
    await lockOrder(tx, userId);
    if ((await getUsedBytes(userId, tx)) + data.length > MAX_ACCOUNT_BYTES) {
      return null;
    }
    const [file] = await tx
      .insert(files)
      .values({ userId, name, type: getImageType(data), data })
      .returning(columns);
    return file;
  });
}

/** What there is to know about a file, without reading it. */
export async function findFile(
  userId: string,
  id: string,
): Promise<StoredFile | undefined> {
  const [file] = await getDb()
    .select(columns)
    .from(files)
    .where(ownFile(userId, id));
  return file;
}

/** The same for several files, or all of them. Those of others are left out. */
export async function listFiles(
  userId: string,
  ids?: string[],
  db: Pick<ReturnType<typeof getDb>, "select"> = getDb(),
): Promise<StoredFile[]> {
  return ids?.length === 0
    ? []
    : db
        .select(columns)
        .from(files)
        .where(and(eq(files.userId, userId), ids && inArray(files.id, ids)));
}

export async function readFile(
  userId: string,
  id: string,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const [file] = await getDb()
    .select({ data: files.data })
    .from(files)
    .where(ownFile(userId, id));
  return file ? new Uint8Array(file.data) : null;
}

/**
 * Deletes the files of everyone that no page, version, template or task has had for some days.
 * What is in the trash still has its own. Returns how many went.
 */
export async function deleteUnusedFiles(): Promise<number> {
  return getDb().transaction(async (tx) => {
    // A page of someone else that names a file does not keep it.
    const isUsed = sql`(${files.userId}, ${files.id}::text) in (
      select user_id, jsonb_array_elements_text(file_ids) from pages
      union all
      select user_id, cover_id::text from pages where cover_id is not null
      union all
      select user_id, jsonb_array_elements_text(file_ids) from page_versions
      union all
      select user_id, jsonb_array_elements_text(file_ids) from templates
      union all
      select user_id, jsonb_array_elements(files) ->> 'id' from tasks
    )`;
    await tx
      .update(files)
      .set({ unusedSince: null })
      .where(sql`${files.unusedSince} is not null and ${isUsed}`);
    await tx
      .update(files)
      .set({ unusedSince: sql`now()` })
      .where(sql`${files.unusedSince} is null and not ${isUsed}`);
    const { rowCount } = await tx
      .delete(files)
      .where(
        sql`${files.unusedSince} < now() - make_interval(days => ${KEPT_FOR_DAYS})`,
      );
    return rowCount ?? 0;
  });
}
