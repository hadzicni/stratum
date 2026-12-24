import { and, eq, isNull } from "drizzle-orm";

import { pages } from "@/db/schema";

/** Pages of the user that are not in the trash. */
export const visiblePages = (userId: string) =>
  and(eq(pages.userId, userId), isNull(pages.deletedAt));

export const visiblePage = (userId: string, id: string) =>
  and(eq(pages.id, id), visiblePages(userId));
