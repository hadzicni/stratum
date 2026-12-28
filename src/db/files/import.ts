import { and, eq, inArray, isNotNull, max, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { inParts } from "@/db/in-parts";
import { listFiles } from "@/db/files/files";
import { findDayNotes } from "@/db/pages/day-notes";
import { trashPage } from "@/db/pages/page-trash";
import { changeTree, getNextPosition } from "@/db/pages/page-tree";
import {
  files,
  lists,
  pages,
  projects,
  statuses,
  taskDependencies,
  tasks,
} from "@/db/schema";
import { deleteList } from "@/db/tasks/lists";
import { deleteStatus } from "@/db/tasks/statuses";
import { deleteTasks, toOwnFiles } from "@/db/tasks/tasks";
import { getLinkedPageIds } from "@/lib/editor/blocks/block-ids";
import type { ImportedIds, NewImport } from "@/lib/markdown/new-import";
import { MAX_STATUSES } from "@/lib/tasks/board";

type Tx = Parameters<Parameters<typeof changeTree>[1]>[0];

/**
 * Adds what is in an import after what the user has. A list or status with the name of
 * another one is that, and a day that has a note keeps it. Returns the lists and statuses
 * that are new.
 */
export async function importData(
  userId: string,
  data: NewImport,
): Promise<Pick<ImportedIds, "listIds" | "statusIds">> {
  // It also locks the order of the lists and statuses.
  const added = await changeTree(userId, async (tx) => {
    const next = await getNextPosition(tx, userId, null);
    const days = data.pages.flatMap(({ day }) => day ?? []);
    const dayNotes = await findDayNotes(tx, userId, days);
    const covers = await findImages(
      tx,
      userId,
      data.pages.flatMap(({ coverId }) => coverId ?? []),
    );
    for (const part of inParts(data.pages)) {
      await tx.insert(pages).values(
        part.map(({ text, position, ...page }) => ({
          ...page,
          coverId: covers.has(page.coverId) ? page.coverId : null,
          // The other one is an ordinary page then.
          day: dayNotes.has(page.day) ? null : page.day,
          userId,
          position: page.parentId ? position : next + position,
          contentText: text,
          linkedPageIds: getLinkedPageIds(page.content),
        })),
      );
    }

    const pagesById = new Map(data.pages.map((page) => [page.id, page]));
    for (const part of inParts(data.projects)) {
      await tx.insert(projects).values(
        part.map(({ completedAt, ...project }) => {
          const { title, icon } = pagesById.get(project.pageId)!;
          return {
            ...project,
            userId,
            name: title,
            icon,
            completedAt: toDate(completedAt),
          };
        }),
      );
    }

    const allLists = await addLists(tx, userId, data);
    const allStatuses = await addStatuses(tx, userId, data);

    const [{ last }] = await tx
      .select({ last: max(tasks.position) })
      .from(tasks)
      .where(eq(tasks.userId, userId));
    const first = Math.max(last ?? 0, 0) + 1;
    const ownFiles = await listFiles(
      userId,
      data.tasks.flatMap(({ files }) => files.map(({ id }) => id)),
      tx,
    );
    const rows = data.tasks.map(
      ({ list, status, createdAt, completedAt, ...task }, index) => ({
        ...task,
        files: toOwnFiles(task.files, ownFiles),
        userId,
        listId: allLists.ids.get(list) ?? null,
        statusId: allStatuses.ids.get(status) ?? null,
        position: first + index,
        createdAt: new Date(createdAt),
        completedAt: toDate(completedAt),
      }),
    );
    for (const part of inParts(rows)) {
      await tx.insert(tasks).values(part);
    }
    const waiting = data.tasks.flatMap(({ id, waitsFor }) =>
      [...new Set(waitsFor)].map((waitsForId) => ({
        userId,
        taskId: id,
        waitsForId,
      })),
    );
    for (const part of inParts(waiting)) {
      await tx.insert(taskDependencies).values(part);
    }
    return { listIds: allLists.added, statusIds: allStatuses.added };
  });
  // Until it knows how much there is now, PostgreSQL can take minutes to list the tasks.
  await getDb().execute(
    sql`analyze ${pages}, ${projects}, ${tasks}, ${taskDependencies}`,
  );
  return added;
}

/** Which of these are images that the user has. */
async function findImages(
  tx: Tx,
  userId: string,
  ids: string[],
): Promise<Set<string | null>> {
  const found = await tx
    .select({ id: files.id })
    .from(files)
    .where(
      and(
        eq(files.userId, userId),
        inArray(files.id, ids),
        isNotNull(files.type),
      ),
    );
  return new Set(found.map(({ id }) => id));
}

const toDate = (value: string | null) =>
  value === null ? null : new Date(value);

type Named = {
  /** By the name. */
  ids: Map<string | null, string>;
  added: string[];
};

async function addLists(
  tx: Tx,
  userId: string,
  data: NewImport,
): Promise<Named> {
  const known = await tx
    .select({ id: lists.id, name: lists.name, position: lists.position })
    .from(lists)
    .where(eq(lists.userId, userId));
  return addMissing(known, data.lists, (missing, last) =>
    tx
      .insert(lists)
      .values(
        missing.map((list, index) => ({
          ...list,
          userId,
          position: last + 1 + index,
        })),
      )
      .returning({ id: lists.id, name: lists.name }),
  );
}

/** Adds as many as fit. The tasks of the others are in the first column. */
async function addStatuses(
  tx: Tx,
  userId: string,
  data: NewImport,
): Promise<Named> {
  const known = await tx
    .select({
      id: statuses.id,
      name: statuses.title,
      position: statuses.position,
    })
    .from(statuses)
    .where(eq(statuses.userId, userId));
  return addMissing(
    known,
    data.statuses.map(({ title, limit }) => ({ name: title, limit })),
    (missing, last) =>
      tx
        .insert(statuses)
        .values(
          missing.map(({ name, limit }, index) => ({
            userId,
            title: name,
            limit,
            position: last + 1 + index,
          })),
        )
        .returning({ id: statuses.id, name: statuses.title }),
    MAX_STATUSES,
  );
}

async function addMissing<T extends { name: string }>(
  known: { id: string; name: string; position: number }[],
  wanted: T[],
  add: (missing: T[], last: number) => Promise<{ id: string; name: string }[]>,
  limit = Infinity,
): Promise<Named> {
  const names = new Set(known.map(({ name }) => name));
  const missing = wanted
    .filter(({ name }) => !names.has(name) && names.add(name))
    .slice(0, Math.max(limit - known.length, 0));
  const last = Math.max(0, ...known.map(({ position }) => position));
  const added = missing.length > 0 ? await add(missing, last) : [];
  return {
    ids: new Map(
      // The first one of those that share a name.
      [...known, ...added].reverse().map(({ id, name }) => [name, id]),
    ),
    added: added.map(({ id }) => id),
  };
}

/** Undoes an import, all of it or nothing. Its pages and tasks go to the trash. */
export async function undoImport(
  userId: string,
  { pageIds, projectIds, taskIds, listIds, statusIds }: ImportedIds,
): Promise<void> {
  await changeTree(userId, async (tx) => {
    // Without them, their notes are ordinary pages.
    await tx
      .delete(projects)
      .where(
        and(eq(projects.userId, userId), inArray(projects.id, projectIds)),
      );
    for (const id of pageIds) {
      await trashPage(userId, id, tx);
    }
    await deleteTasks(userId, taskIds, tx);
    for (const id of listIds) {
      await deleteList(userId, id, tx);
    }
    for (const id of statusIds) {
      await deleteStatus(userId, id, tx);
    }
  });
}
