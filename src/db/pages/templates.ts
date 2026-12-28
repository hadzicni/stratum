import {
  and,
  asc,
  eq,
  getTableColumns,
  inArray,
  isNull,
  lt,
  sql,
} from "drizzle-orm";

import { getDb } from "@/db";
import { selectShown } from "@/db/pages/page-tasks";
import { visiblePage } from "@/db/pages/visible-pages";
import { projectOfPage } from "@/db/projects/visible-projects";
import { pages, tasks, templates } from "@/db/schema";
import { getLinkedPageIds, getTaskIds } from "@/lib/editor/blocks/block-ids";
import { parsePageContent } from "@/lib/editor/content";
import {
  fromTemplateContent,
  isEmptyContent,
  toTemplateContent,
  type Template,
} from "@/lib/pages/templates";

const visibleTo = (userId: string) =>
  and(eq(templates.userId, userId), isNull(templates.deletedAt));

const columns = {
  id: templates.id,
  title: templates.title,
  icon: templates.icon,
  content: templates.content,
};

/** Lists the templates that the user saved, by name. */
export async function listTemplates(userId: string): Promise<Template[]> {
  return getDb()
    .select(columns)
    .from(templates)
    .where(visibleTo(userId))
    .orderBy(asc(sql`lower(${templates.title})`), asc(templates.id));
}

export async function getTemplate(
  userId: string,
  id: string,
): Promise<Template | undefined> {
  const [template] = await getDb()
    .select(columns)
    .from(templates)
    .where(and(eq(templates.id, id), visibleTo(userId)));
  return template;
}

export type SavedTemplate = {
  id: string;
  /** The template with the same title that it took the place of. */
  replacedId: string | null;
};

/**
 * Saves a page as a template, in place of the one with the same title. Returns
 * null if the page is gone or empty.
 */
export async function saveTemplate(
  userId: string,
  pageId: string,
): Promise<SavedTemplate | null> {
  return getDb().transaction(async (tx) => {
    const [page] = await tx
      .select({
        title: pages.title,
        icon: pages.icon,
        content: pages.content,
      })
      .from(pages)
      .where(visiblePage(userId, pageId));
    if (!page?.content || isEmptyContent(page.content)) {
      return null;
    }
    const shown = await selectShown(
      tx,
      userId,
      inArray(tasks.blockId, getTaskIds(page.content)),
    );
    const titles = new Map(
      shown
        .filter(({ deletedAt }) => deletedAt === null)
        .map(({ blockId, title }) => [blockId!, title]),
    );
    const [replaced] = await tx
      .update(templates)
      .set({ deletedAt: new Date() })
      .where(and(visibleTo(userId), eq(templates.title, page.title)))
      .returning({ id: templates.id });
    const [{ id }] = await tx
      .insert(templates)
      .values({
        userId,
        ...page,
        content: toTemplateContent(page.content, titles),
      })
      .returning({ id: templates.id });
    return { id, replacedId: replaced?.id ?? null };
  });
}

/** Forgets templates that were deleted, once that cannot be undone anymore. */
export async function deleteOldTemplates(): Promise<number> {
  const { rowCount } = await getDb()
    .delete(templates)
    .where(lt(templates.deletedAt, sql`now() - interval '1 day'`));
  return rowCount ?? 0;
}

/** Hides a template or shows it again. */
export async function setTemplateDeleted(
  userId: string,
  id: string,
  deleted: boolean,
): Promise<void> {
  await getDb()
    .update(templates)
    .set({ deletedAt: deleted ? new Date() : null })
    .where(and(eq(templates.id, id), eq(templates.userId, userId)));
}

/**
 * Fills an empty page from a template and creates its tasks. The page keeps a
 * title and an icon that it already has. Returns false if it is not empty.
 */
export async function applyTemplate(
  userId: string,
  pageId: string,
  template: Omit<Template, "id">,
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const [page] = await tx
      .select({
        ...getTableColumns(pages),
        projectId: projectOfPage(sql`pages.id`),
      })
      .from(pages)
      .where(and(visiblePage(userId, pageId), eq(pages.isFolder, false)))
      .for("update");
    if (!page || !isEmptyContent(page.content)) {
      return false;
    }
    const filled = fromTemplateContent(template.content);
    const parsed = parsePageContent(JSON.stringify(filled.content));
    if ("error" in parsed) {
      throw new Error("Invalid template.");
    }
    await tx
      .update(pages)
      .set({
        title: page.title || template.title,
        // The icon of a project is its own.
        icon: page.icon ?? (page.projectId ? null : template.icon),
        content: parsed.content,
        contentText: parsed.text,
        linkedPageIds: getLinkedPageIds(parsed.content),
        revision: page.revision + 1,
        editedAt: sql`now()`,
      })
      .where(eq(pages.id, pageId));
    if (filled.tasks.length > 0) {
      await tx.insert(tasks).values(
        filled.tasks.map((task) => ({
          userId,
          pageId,
          projectId: page.projectId,
          ...task,
        })),
      );
    }
    return true;
  });
}
