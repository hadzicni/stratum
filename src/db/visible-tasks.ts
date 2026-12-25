import { and, eq, isNull, sql } from "drizzle-orm";

import { pages, tasks } from "@/db/schema";

export const isInTrashedPage = sql`exists (
  select 1 from ${pages} as trashed
  where trashed.id = ${tasks.pageId} and trashed.deleted_at is not null
)`;

/**
 * The tasks a user can see. Every query uses it, except for those about the trash. Tasks
 * of a page in the trash are hidden together with the page.
 */
export const visibleTo = (userId: string) =>
  and(
    eq(tasks.userId, userId),
    isNull(tasks.deletedAt),
    sql`not ${isInTrashedPage}`,
  );
