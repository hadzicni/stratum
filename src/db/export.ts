import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db";
import { getBirthDate } from "@/db/account";
import { listLists } from "@/db/lists";
import { selectShown } from "@/db/page-tasks";
import { pages, tasks } from "@/db/schema";
import { listColumns } from "@/db/statuses";
import { countTasks, listAllTasks } from "@/db/tasks";
import { listTemplates } from "@/db/templates";
import { visiblePages } from "@/db/visible-pages";
import type { ExportedData } from "@/lib/markdown/archive";

/** Reads everything outside the trash that belongs to a user. */
export async function getExportedData(
  userId: string,
): Promise<Omit<ExportedData, "timeZone">> {
  const [userPages, userTasks, shown, lists, columns, templates, birthDate] =
    await Promise.all([
      getDb()
        .select({
          id: pages.id,
          parentId: pages.parentId,
          isFolder: pages.isFolder,
          title: pages.title,
          icon: pages.icon,
          content: pages.content,
          day: pages.day,
        })
        .from(pages)
        .where(visiblePages(userId))
        .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id)),
      listAllTasks(userId),
      selectShown(getDb(), userId, isNull(tasks.deletedAt)),
      listLists(userId),
      listColumns(userId),
      listTemplates(userId),
      getBirthDate(userId),
    ]);
  return {
    pages: userPages,
    tasks: userTasks,
    shownTasks: new Map(shown.map((task) => [task.blockId!, task])),
    lists,
    columns,
    templates,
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
