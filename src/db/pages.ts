import {
  and,
  arrayContains,
  asc,
  desc,
  eq,
  getTableColumns,
  ilike,
  inArray,
  isNotNull,
  isNull,
  max,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import type { JSONContent } from "@tiptap/core";

import { getDb } from "@/db";
import { findFile } from "@/db/files";
import { syncPageTasks } from "@/db/page-tasks";
import { getVersion, isWorthKeeping, keepVersion } from "@/db/page-versions";
import { pages, user, type Page } from "@/db/schema";
import { freePage, visiblePage, visiblePages } from "@/db/visible-pages";
import { projectOfPage } from "@/db/visible-projects";
import { parsePageContent, type PageContent } from "@/lib/editor/content";
import {
  getLinkedPageIds,
  getLinkedTaskIds,
  getTaskIds,
} from "@/lib/editor/block-ids";
import { toLikePattern } from "@/lib/search";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** A page as shown in the sidebar. */
export type PageSummary = Pick<
  Page,
  "id" | "parentId" | "isFolder" | "title" | "icon" | "favoritedAt" | "day"
> & {
  /** The project whose notes are in it. */
  projectId: string | null;
};

// Drizzle leaves out the name of the table in a selection, so it is written here.
const projectId = projectOfPage(sql`pages.id`).as("project_id");

const summary = {
  id: pages.id,
  parentId: pages.parentId,
  isFolder: pages.isFolder,
  title: pages.title,
  icon: pages.icon,
  favoritedAt: pages.favoritedAt,
  day: pages.day,
  projectId,
};

/** The time of an edit, unless the value is the same as before. */
const editedUnless = (same: SQL) =>
  sql`case when ${same} then ${pages.editedAt} else now() end`;

const ownPage = (userId: string, id: string) =>
  and(eq(pages.id, id), eq(pages.userId, userId));

/**
 * Runs changes to the page tree of a user one after the other, so that two moves
 * at the same time cannot put two pages inside each other.
 */
export function changeTree<T>(userId: string, change: (tx: Tx) => Promise<T>) {
  return getDb().transaction(async (tx) => {
    await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for("no key update");
    return change(tx);
  });
}

/** Selects the IDs of a page and of the pages inside it that match. */
export const subtree = (userId: string, id: string, condition: SQL) => sql`(
  with recursive subtree as (
    select id from pages
    where id = ${id} and user_id = ${userId} and ${condition}
    union
    select pages.id from pages
    join subtree on pages.parent_id = subtree.id
    where pages.user_id = ${userId} and ${condition}
  )
  select id from subtree
)`;

const deletedTogetherWith = (id: string) =>
  sql`pages.deleted_at = (select deleted_at from pages where id = ${id})`;

/** Lists all pages outside the trash, in the order they have in the tree. */
export async function listPages(userId: string): Promise<PageSummary[]> {
  return getDb()
    .select(summary)
    .from(pages)
    .where(visiblePages(userId))
    .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id));
}

/** Lists the first pages and folders that are directly inside one. */
export async function listInside(
  userId: string,
  id: string,
  limit: number,
): Promise<PageSummary[]> {
  return getDb()
    .select(summary)
    .from(pages)
    .where(and(visiblePages(userId), eq(pages.parentId, id)))
    .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id))
    .limit(limit);
}

/** When the pages directly inside a folder were last edited, by their IDs. */
export async function listEditsInside(
  userId: string,
  id: string,
): Promise<Map<string, Date>> {
  const edits = await getDb()
    .select({ id: pages.id, editedAt: pages.editedAt })
    .from(pages)
    .where(
      and(
        visiblePages(userId),
        eq(pages.parentId, id),
        eq(pages.isFolder, false),
      ),
    );
  return new Map(edits.map(({ id, editedAt }) => [id, editedAt]));
}

/** A page as shown in a link to it. */
export type LinkedPage = Pick<Page, "id" | "isFolder" | "title" | "icon"> & {
  trashed: boolean;
};

/** Lists the pages with some IDs, also those in the trash. */
export async function listLinkedPages(
  userId: string,
  ids: string[],
): Promise<LinkedPage[]> {
  return ids.length === 0
    ? []
    : getDb()
        .select({
          id: pages.id,
          isFolder: pages.isFolder,
          title: pages.title,
          icon: pages.icon,
          trashed: sql<boolean>`${pages.deletedAt} is not null`,
        })
        .from(pages)
        .where(and(eq(pages.userId, userId), inArray(pages.id, ids)));
}

/** Lists the pages that link to a page, outside the trash. */
export async function listBacklinks(
  userId: string,
  id: string,
): Promise<PageSummary[]> {
  return getDb()
    .select(summary)
    .from(pages)
    .where(
      and(
        visiblePages(userId),
        arrayContains(pages.linkedPageIds, [id]),
        ne(pages.id, id),
      ),
    )
    .orderBy(asc(sql`lower(${pages.title})`), asc(pages.id));
}

/** A page found by its title or text, with the text around the first match. */
export type FoundPage = Pick<
  PageSummary,
  "id" | "isFolder" | "title" | "icon" | "projectId"
> & {
  excerpt: string;
};

const EXCERPT_LENGTH = 160;
const EXCERPT_BEFORE_MATCH = 40;

/** Finds pages that contain all words, those with them in the title first. */
export async function searchPages(
  userId: string,
  words: string[],
  limit: number,
): Promise<FoundPage[]> {
  if (words.length === 0) {
    return [];
  }
  const patterns = words.map(toLikePattern);
  const inTitle = and(
    ...patterns.map((pattern) => ilike(pages.title, pattern)),
  );
  const position = sql`strpos(lower(${pages.contentText}), lower(${words[0]}))`;
  return getDb()
    .select({
      id: pages.id,
      isFolder: pages.isFolder,
      title: pages.title,
      icon: pages.icon,
      projectId,
      // Starts with a whole word.
      excerpt: sql<string>`case
        when ${position} > ${EXCERPT_BEFORE_MATCH} then '…' || regexp_replace(
          substr(${pages.contentText}, ${position} - ${EXCERPT_BEFORE_MATCH}, ${EXCERPT_LENGTH}),
          '^\\S*\\s+',
          ''
        )
        else left(${pages.contentText}, ${EXCERPT_LENGTH})
      end`,
    })
    .from(pages)
    .where(
      and(
        visiblePages(userId),
        ...patterns.map((pattern) =>
          or(ilike(pages.title, pattern), ilike(pages.contentText, pattern)),
        ),
      ),
    )
    .orderBy(
      sql`${inTitle} desc`,
      asc(sql`lower(${pages.title})`),
      asc(pages.id),
    )
    .limit(limit);
}

/** Returns a page, also one in the trash. */
export async function getPage(
  userId: string,
  id: string,
): Promise<(Page & Pick<PageSummary, "projectId">) | undefined> {
  const [page] = await getDb()
    .select({ ...getTableColumns(pages), projectId })
    .from(pages)
    .where(ownPage(userId, id));
  return page;
}

/** The position after the last page inside of a parent, or at the top level. */
export async function getNextPosition(
  db: Pick<ReturnType<typeof getDb>, "select">,
  userId: string,
  parentId: string | null,
): Promise<number> {
  const [{ last }] = await db
    .select({ last: max(pages.position) })
    .from(pages)
    .where(and(visiblePages(userId), inParent(parentId)));
  return (last ?? -1) + 1;
}

/** Creates an empty page or folder at the end. Returns null if its parent is gone. */
export async function createPage(
  userId: string,
  {
    parentId,
    title = "",
    isFolder = false,
  }: { parentId: string | null; title?: string; isFolder?: boolean },
): Promise<string | null> {
  return changeTree(userId, async (tx) => {
    if (parentId && !(await isVisible(tx, userId, parentId))) {
      return null;
    }
    const position = await getNextPosition(tx, userId, parentId);
    const [{ id }] = await tx
      .insert(pages)
      .values({ userId, parentId, isFolder, title, position })
      .returning({ id: pages.id });
    return id;
  });
}

export type RenameResult =
  | { status: "saved" }
  | { status: "conflict"; title: string }
  | { status: "missing" };

/**
 * Renames a page. With `expected`, it only replaces that title, so that a tab
 * with an outdated title does not overwrite a newer one unnoticed.
 */
export async function renamePage(
  userId: string,
  id: string,
  title: string,
  expected?: string,
): Promise<RenameResult> {
  const renamed = await getDb()
    .update(pages)
    .set({ title, editedAt: editedUnless(eq(pages.title, title)) })
    .where(
      and(
        freePage(userId, id),
        expected === undefined ? undefined : eq(pages.title, expected),
      ),
    )
    .returning({ id: pages.id });
  if (renamed.length > 0) {
    return { status: "saved" };
  }
  const page = await getPage(userId, id);
  if (!page || page.deletedAt) {
    return { status: "missing" };
  }
  return page.title === title
    ? { status: "saved" }
    : { status: "conflict", title: page.title };
}

export type SaveResult =
  | {
      status: "saved";
      revision: number;
      /** The page shows other tasks than before. */
      tasksChanged?: boolean;
    }
  | { status: "conflict"; revision: number; content: JSONContent | null }
  | { status: "missing" };

/**
 * What a change to the text needs to know about the page, which nobody else changes then.
 * Also says whether the page already has the next text.
 */
async function lockText(
  tx: Tx,
  userId: string,
  id: string,
  next: JSONContent | null = null,
) {
  const [page] = await tx
    .select({
      id: pages.id,
      userId: pages.userId,
      revision: pages.revision,
      content: pages.content,
      contentText: pages.contentText,
      editedAt: pages.editedAt,
      createdAt: pages.createdAt,
      same: sql<boolean>`${pages.content} is not distinct from ${next && JSON.stringify(next)}::jsonb`,
    })
    .from(pages)
    .where(and(visiblePage(userId, id), eq(pages.isFolder, false)))
    .for("no key update");
  return page;
}

/** Writes the text of a page, whose tasks follow it. */
async function writeText(
  tx: Tx,
  page: NonNullable<Awaited<ReturnType<typeof lockText>>>,
  { content, text }: PageContent,
) {
  const { id, userId } = page;
  const revision = page.revision + 1;
  await tx
    .update(pages)
    .set({
      content,
      contentText: text,
      linkedPageIds: getLinkedPageIds(content),
      revision,
      editedAt: sql`now()`,
    })
    .where(ownPage(userId, id));
  const before = getTaskIds(page.content);
  const after = getTaskIds(content);
  const removed = before.filter((block) => !after.includes(block));
  const added = after.filter((block) => !before.includes(block));
  await syncPageTasks(tx, userId, id, { removed, added });
  return { revision, tasksChanged: removed.length + added.length > 0 };
}

/**
 * Saves the content of a page, if it still has the revision that the user
 * started from. Otherwise it returns the newer content.
 */
export async function savePageContent(
  userId: string,
  id: string,
  { baseRevision, content, text }: PageContent & { baseRevision: number },
): Promise<SaveResult> {
  return getDb().transaction(async (tx) => {
    const page = await lockText(tx, userId, id, content);
    if (!page) {
      return { status: "missing" };
    }
    // The answer to an earlier attempt may have been lost on the way.
    if (page.same) {
      return { status: "saved", revision: page.revision };
    }
    if (page.revision !== baseRevision) {
      const { revision, content } = page;
      return { status: "conflict", revision, content };
    }
    if (await isWorthKeeping(tx, page, text)) {
      await keepVersion(tx, page);
    }
    const { revision, tasksChanged } = await writeText(tx, page, {
      content,
      text,
    });
    const linkedBefore = getLinkedTaskIds(page.content);
    const hasNewLinks = getLinkedTaskIds(content).some(
      (id) => !linkedBefore.includes(id),
    );
    return {
      status: "saved",
      revision,
      ...((tasksChanged || hasNewLinks) && { tasksChanged: true }),
    };
  });
}

/**
 * Gives a page the text of an earlier version. What it has now is kept as a version too,
 * whose ID is returned. Returns null if the page or the version is gone.
 */
export async function restoreVersion(
  userId: string,
  id: string,
  versionId: string,
): Promise<string | null> {
  return getDb().transaction(async (tx) => {
    const page = await lockText(tx, userId, id);
    const version = page && (await getVersion(userId, id, versionId, tx));
    if (!version) {
      return null;
    }
    const parsed = parsePageContent(JSON.stringify(version.content));
    if ("error" in parsed) {
      throw new Error("Invalid version.");
    }
    const keptId = await keepVersion(tx, page);
    await writeText(tx, page, parsed);
    return keptId;
  });
}

export async function setPageIcon(
  userId: string,
  id: string,
  icon: string | null,
): Promise<void> {
  const same = sql`${pages.icon} is not distinct from ${icon}::text`;
  await getDb()
    .update(pages)
    .set({ icon, editedAt: editedUnless(same) })
    .where(freePage(userId, id));
}

/** Gives a page one of the images of its owner as its cover, or none. */
export async function setPageCover(
  userId: string,
  id: string,
  coverId: string | null,
): Promise<void> {
  if (coverId && !(await findFile(userId, coverId))?.type) {
    throw new Error("Invalid cover.");
  }
  const same = sql`${pages.coverId} is not distinct from ${coverId}::uuid`;
  await getDb()
    .update(pages)
    .set({ coverId, editedAt: editedUnless(same) })
    .where(freePage(userId, id));
}

export async function setPageFavorite(
  userId: string,
  id: string,
  favorite: boolean,
): Promise<void> {
  await getDb()
    .update(pages)
    .set({ favoritedAt: favorite ? new Date() : null })
    .where(visiblePage(userId, id));
}

/** Lists the IDs of the pages with the same parent, in their order. */
export async function listSiblings(
  tx: Tx,
  userId: string,
  parentId: string | null,
): Promise<string[]> {
  const siblings = await tx
    .select({ id: pages.id })
    .from(pages)
    .where(and(visiblePages(userId), inParent(parentId)))
    .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id));
  return siblings.map(({ id }) => id);
}

/** Puts pages with the same parent into an order. */
export const saveOrder = (tx: Tx, userId: string, order: string[]) =>
  tx.execute(sql`
    update pages set position = ordered.position - 1
    from unnest(${sql.param(order)}::uuid[]) with ordinality as ordered (id, position)
    where pages.id = ordered.id and pages.user_id = ${userId}
  `);

/**
 * Moves a page into another page or to the top level, before the given page or
 * to the end. Returns false if that is not possible.
 */
export async function movePage(
  userId: string,
  id: string,
  { parentId, beforeId }: { parentId: string | null; beforeId: string | null },
): Promise<boolean> {
  if (beforeId === id) {
    return false;
  }
  return changeTree(userId, async (tx) => {
    if ((await tx.$count(pages, freePage(userId, id))) === 0) {
      return false;
    }
    if (parentId) {
      const inside = sql`${parentId}::uuid in ${subtree(userId, id, sql`true`)}`;
      const [target] = await tx
        .select({ inside: sql<boolean>`${inside}` })
        .from(pages)
        .where(visiblePage(userId, parentId));
      // A page cannot move into itself or into a page inside it.
      if (!target || target.inside) {
        return false;
      }
    }
    const siblings = await listSiblings(tx, userId, parentId);
    const order = siblings.filter((page) => page !== id);
    const index = beforeId ? order.indexOf(beforeId) : order.length;
    if (index === -1) {
      return false;
    }
    order.splice(index, 0, id);
    await tx.update(pages).set({ parentId }).where(ownPage(userId, id));
    await saveOrder(tx, userId, order);
    return true;
  });
}

/** Moves a page and the pages inside it to the trash. */
export async function trashPage(userId: string, id: string): Promise<void> {
  await changeTree(userId, async (tx) => {
    if ((await tx.$count(pages, freePage(userId, id))) > 0) {
      await tx
        .update(pages)
        .set({ deletedAt: sql`now()` })
        .where(
          sql`${pages.id} in ${subtree(userId, id, sql`pages.deleted_at is null`)}`,
        );
    }
  });
}

/**
 * Restores a page with the pages that went to the trash together with it. It
 * moves to the top level if the page around it is not there anymore.
 */
export async function restorePage(userId: string, id: string): Promise<void> {
  await changeTree(userId, async (tx) => {
    const [page] = await tx.select().from(pages).where(ownPage(userId, id));
    if (!page?.deletedAt) {
      return;
    }
    await tx
      .update(pages)
      .set({ deletedAt: null })
      .where(
        sql`${pages.id} in ${subtree(userId, id, deletedTogetherWith(id))}`,
      );
    if (page.parentId && !(await isVisible(tx, userId, page.parentId))) {
      await tx.update(pages).set({ parentId: null }).where(ownPage(userId, id));
    }
  });
}

/**
 * Deletes a page in the trash for good, with the pages that went there together
 * with it. Pages inside it that were deleted on their own stay in the trash.
 */
export async function deletePageForever(
  userId: string,
  id: string,
): Promise<void> {
  await changeTree(userId, async (tx) => {
    const together = subtree(userId, id, deletedTogetherWith(id));
    await tx
      .update(pages)
      .set({ parentId: null })
      .where(
        and(
          eq(pages.userId, userId),
          sql`${pages.parentId} in ${together}`,
          sql`${pages.id} not in ${together}`,
        ),
      );
    // The foreign key deletes the pages inside it.
    await tx
      .delete(pages)
      .where(and(ownPage(userId, id), isNotNull(pages.deletedAt)));
  });
}

export type TrashedPage = Pick<Page, "id" | "isFolder" | "title" | "icon"> & {
  /** The day the page was deleted, in the given time zone. */
  deletedOn: string;
  /** How many pages inside it went to the trash together with it, without folders. */
  pagesInside: number;
};

/**
 * Lists what was moved to the trash, latest first. Pages that were deleted
 * together with the page around them are only counted.
 */
export async function listTrash(
  userId: string,
  timeZone: string,
): Promise<TrashedPage[]> {
  const deleted = await getDb()
    .select({
      id: pages.id,
      parentId: pages.parentId,
      isFolder: pages.isFolder,
      title: pages.title,
      icon: pages.icon,
      // As text, because a Date drops the microseconds.
      deletedAt: sql<string>`${pages.deletedAt}::text`,
      deletedOn: sql<string>`to_char(${pages.deletedAt} at time zone ${timeZone}, 'YYYY-MM-DD')`,
    })
    .from(pages)
    .where(and(eq(pages.userId, userId), isNotNull(pages.deletedAt)))
    .orderBy(desc(pages.deletedAt), asc(pages.id));
  const byId = new Map(deleted.map((page) => [page.id, page]));
  const pagesInside = new Map<string, number>();
  const roots = deleted.filter((page) => {
    let root = page;
    let parent = byId.get(root.parentId ?? "");
    while (parent?.deletedAt === root.deletedAt) {
      root = parent;
      parent = byId.get(root.parentId ?? "");
    }
    if (root !== page && !page.isFolder) {
      pagesInside.set(root.id, (pagesInside.get(root.id) ?? 0) + 1);
    }
    return root === page;
  });
  return roots.map(({ id, isFolder, title, icon, deletedOn }) => ({
    id,
    isFolder,
    title,
    icon,
    deletedOn,
    pagesInside: pagesInside.get(id) ?? 0,
  }));
}

const inParent = (parentId: string | null) =>
  parentId ? eq(pages.parentId, parentId) : isNull(pages.parentId);

async function isVisible(tx: Tx, userId: string, id: string) {
  const found = await tx
    .select({ id: pages.id })
    .from(pages)
    .where(visiblePage(userId, id));
  return found.length > 0;
}
