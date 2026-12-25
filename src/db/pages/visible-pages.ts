import { and, eq, isNull, sql } from "drizzle-orm";

import { projectOfPage } from "@/db/projects/visible-projects";
import { pages } from "@/db/schema";

/** A page of the user, also one in the trash. */
export const ownPage = (userId: string, id: string) =>
  and(eq(pages.id, id), eq(pages.userId, userId));

/** Pages of the user that are not in the trash. */
export const visiblePages = (userId: string) =>
  and(eq(pages.userId, userId), isNull(pages.deletedAt));

export const visiblePage = (userId: string, id: string) =>
  and(eq(pages.id, id), visiblePages(userId));

/**
 * A page that is not the one of a project, whose name, icon and place only change together
 * with it.
 */
export const freePage = (userId: string, id: string) =>
  and(visiblePage(userId, id), sql`${projectOfPage(pages.id)} is null`);
