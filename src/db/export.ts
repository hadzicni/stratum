import { and, asc, eq, isNull, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { getBirthDate } from "@/db/account";
import { listFiles } from "@/db/files";
import { listLists } from "@/db/lists";
import { selectShown } from "@/db/page-tasks";
import { listProjects } from "@/db/projects";
import { pages, tasks } from "@/db/schema";
import { listColumns } from "@/db/statuses";
import { countTasks, listAllTasks } from "@/db/task-queries";
import { listTemplates } from "@/db/templates";
import { visiblePages } from "@/db/visible-pages";
import { projectOfPage } from "@/db/visible-projects";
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
