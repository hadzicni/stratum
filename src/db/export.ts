import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db";
import { listLists } from "@/db/lists";
import { selectShown } from "@/db/page-tasks";
import { pages, tasks } from "@/db/schema";
import { countTasks, listAllTasks } from "@/db/tasks";
import { listTemplates } from "@/db/templates";
import type { ExportedData } from "@/lib/markdown/archive";

const visiblePages = (userId: string) =>
  and(eq(pages.userId, userId), isNull(pages.deletedAt));

/** Reads everything outside the trash that belongs to a user. */
export async function getExportedData(
  userId: string,
): Promise<Omit<ExportedData, "timeZone">> {
  const [userPages, userTasks, shown, lists, templates] = await Promise.all([
    getDb()
      .select({
        id: pages.id,
        parentId: pages.parentId,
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
    listTemplates(userId),
  ]);
  return {
    pages: userPages,
    tasks: userTasks,
    shownTasks: new Map(shown.map((task) => [task.blockId!, task])),
    lists,
    templates,
  };
}

/** Counts what an export has. */
export async function countExported(
  userId: string,
): Promise<{ pages: number; tasks: number }> {
  const [pageCount, taskCount] = await Promise.all([
    getDb().$count(pages, visiblePages(userId)),
    countTasks(userId),
  ]);
  return { pages: pageCount, tasks: taskCount };
}
