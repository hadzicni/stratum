import { and, asc, eq, isNull, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { getBirthDate } from "@/db/account/account";
import { listFiles } from "@/db/files/files";
import { selectShown } from "@/db/pages/page-tasks";
import { listTemplates } from "@/db/pages/templates";
import { visiblePages } from "@/db/pages/visible-pages";
import { listProjects } from "@/db/projects/projects";
import { projectOfPage } from "@/db/projects/visible-projects";
import { pages, tasks } from "@/db/schema";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { countTasks, listAllTasks } from "@/db/tasks/task-queries";
import type { ExportedData } from "@/lib/markdown/archive";

/** Reads everything outside the trash that belongs to a user. */
export async function getExportedData(userId: string): Promise<ExportedData> {
  const [
    userPages,
    userTasks,
    shown,
    lists,
    projects,
    columns,
    templates,
    files,
    birthDate,
  ] = await Promise.all([
    getDb()
      .select({
        id: pages.id,
        parentId: pages.parentId,
        isFolder: pages.isFolder,
        title: pages.title,
        icon: pages.icon,
        coverId: pages.coverId,
        isWide: pages.isWide,
        isLocked: pages.isLocked,
        content: pages.content,
        day: pages.day,
        projectId: projectOfPage(sql`pages.id`),
      })
      .from(pages)
      .where(visiblePages(userId))
      .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id)),
    listAllTasks(userId),
    selectShown(getDb(), userId, isNull(tasks.deletedAt)),
    listLists(userId),
    listProjects(userId),
    listColumns(userId),
    listTemplates(userId),
    listFiles(userId),
    getBirthDate(userId),
  ]);
  return {
    pages: userPages,
    tasks: userTasks,
    shownTasks: new Map(shown.map((task) => [task.blockId!, task])),
    lists,
    projects,
    columns,
    templates,
    files,
    birthDate,
  };
}

/** Counts the pages, without folders, and the tasks that an export has. */
export async function countExported(
  userId: string,
): Promise<{ pages: number; tasks: number }> {
  const [pageCount, taskCount] = await Promise.all([
    getDb().$count(pages, and(visiblePages(userId), eq(pages.isFolder, false))),
    countTasks(userId),
  ]);
  return { pages: pageCount, tasks: taskCount };
}
