import { and, asc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { changeTree, getNextPosition } from "@/db/pages/page-tree";
import {
  visibleProject,
  visibleProjects,
} from "@/db/projects/visible-projects";
import { pages, projects, tasks, type Project } from "@/db/schema";
import { isEmptyContent } from "@/lib/pages/templates";
import type { ProjectInput } from "@/lib/projects/project-input";

/** What the views show of a project. */
export type ProjectSummary = Pick<
  Project,
  "id" | "name" | "icon" | "startDate" | "endDate" | "completedAt" | "pageId"
>;

/** Lists the projects, those that end first at the top and completed ones last. */
export async function listProjects(userId: string): Promise<ProjectSummary[]> {
  return getDb()
    .select({
      id: projects.id,
      name: projects.name,
      icon: projects.icon,
      startDate: projects.startDate,
      endDate: projects.endDate,
      completedAt: projects.completedAt,
      pageId: projects.pageId,
    })
    .from(projects)
    .where(visibleProjects(userId))
    .orderBy(
      sql`${projects.completedAt} desc nulls first`,
      asc(projects.endDate),
      asc(projects.createdAt),
      asc(projects.id),
    );
}

/** Creates a project with an empty page for its notes. */
export async function createProject(
  userId: string,
  input: ProjectInput,
): Promise<string> {
  return changeTree(userId, async (tx) => {
    const [page] = await tx
      .insert(pages)
      .values({
        userId,
        title: input.name,
        icon: input.icon,
        position: await getNextPosition(tx, userId, null),
      })
      .returning({ id: pages.id });
    const [{ id }] = await tx
      .insert(projects)
      .values({ userId, pageId: page.id, ...input })
      .returning({ id: projects.id });
    return id;
  });
}

/** Changes a project, and its page with it. */
async function changeProject(
  userId: string,
  id: string,
  change: ProjectInput | Pick<Project, "icon">,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [project] = await tx
      .update(projects)
      .set(change)
      .where(visibleProject(userId, id))
      .returning({ pageId: projects.pageId });
    if (project) {
      await tx
        .update(pages)
        .set({
          icon: change.icon,
          ...("name" in change && { title: change.name }),
        })
        .where(eq(pages.id, project.pageId));
    }
  });
}

export const updateProject = (
  userId: string,
  id: string,
  input: ProjectInput,
): Promise<void> => changeProject(userId, id, input);

export const setProjectIcon = (
  userId: string,
  id: string,
  icon: string | null,
): Promise<void> => changeProject(userId, id, { icon });

/** Completes a project or takes that back. Its tasks stay as they are. */
export async function setProjectCompleted(
  userId: string,
  id: string,
  completed: boolean,
): Promise<void> {
  await getDb()
    .update(projects)
    .set({
      completedAt: completed
        ? sql`coalesce(${projects.completedAt}, now())`
        : null,
    })
    .where(visibleProject(userId, id));
}

/** Forgets projects that were deleted, once that cannot be undone anymore. */
export async function deleteOldProjects(): Promise<number> {
  const { rowCount } = await getDb()
    .delete(projects)
    .where(lt(projects.deletedAt, sql`now() - interval '1 day'`));
  return rowCount ?? 0;
}

/**
 * Deletes a project. Its tasks stay, without a project, and its notes become an ordinary
 * page, unless there are none. For a while, `restoreProject()` can undo it.
 */
export async function deleteProject(userId: string, id: string): Promise<void> {
  await changeTree(userId, async (tx) => {
    const [project] = await tx
      .select({ pageId: projects.pageId, content: pages.content })
      .from(projects)
      .innerJoin(pages, eq(pages.id, projects.pageId))
      .where(visibleProject(userId, id));
    if (!project) {
      return;
    }
    const released = await tx
      .update(tasks)
      .set({ projectId: null })
      .where(and(eq(tasks.userId, userId), eq(tasks.projectId, id)))
      .returning({ id: tasks.id });
    await tx
      .update(projects)
      .set({
        deletedAt: sql`now()`,
        deletedTaskIds: released.map(({ id }) => id),
      })
      .where(eq(projects.id, id));
    const inside = await tx.$count(pages, eq(pages.parentId, project.pageId));
    if (isEmptyContent(project.content) && inside === 0) {
      await tx
        .update(pages)
        .set({ deletedAt: sql`now()` })
        .where(eq(pages.id, project.pageId));
    }
  });
}

/** Undoes `deleteProject()`. A task that belongs to another project by now stays there. */
export async function restoreProject(
  userId: string,
  id: string,
): Promise<void> {
  await changeTree(userId, async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.id, id),
          eq(projects.userId, userId),
          isNotNull(projects.deletedAt),
        ),
      );
    if (!project) {
      return;
    }
    await tx
      .update(projects)
      .set({ deletedAt: null, deletedTaskIds: [] })
      .where(eq(projects.id, id));
    await tx
      .update(pages)
      .set({
        title: project.name,
        icon: project.icon,
        parentId: null,
        deletedAt: null,
      })
      .where(eq(pages.id, project.pageId));
    await tx
      .update(tasks)
      .set({ projectId: id })
      .where(
        and(
          eq(tasks.userId, userId),
          inArray(tasks.id, project.deletedTaskIds),
          isNull(tasks.projectId),
        ),
      );
  });
}
