import {
  and,
  arrayContains,
  asc,
  eq,
  getTableColumns,
  ilike,
  inArray,
  ne,
  or,
  sql,
} from "drizzle-orm";

import { getDb } from "@/db";
import { visiblePages, ownPage } from "@/db/pages/visible-pages";
import { projectOfPage } from "@/db/projects/visible-projects";
import { pages, type Page } from "@/db/schema";
import { toLikePattern } from "@/lib/search";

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
