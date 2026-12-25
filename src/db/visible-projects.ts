import { and, eq, isNull, sql, type SQLWrapper } from "drizzle-orm";

import { projects } from "@/db/schema";

/** Projects of the user that were not deleted. */
export const visibleProjects = (userId: string) =>
  and(eq(projects.userId, userId), isNull(projects.deletedAt));

export const visibleProject = (userId: string, id: string) =>
  and(eq(projects.id, id), visibleProjects(userId));

/** Selects the ID of the project whose notes are in a page, or null for any other page. */
export const projectOfPage = (pageId: SQLWrapper | string) =>
  sql<string | null>`(
    select project.id from ${projects} as project
    where project.page_id = ${pageId} and project.deleted_at is null
  )`;
