import type { ComponentProps } from "react";

import { LinksProvider } from "@/components/editor/mentions/links-context";
import { PageContent } from "@/components/editor/page-content";
import { PageEditor } from "@/components/editor/page-editor";
import { TextWithOutline } from "@/components/editor/page-outline";
import type { PageTasks } from "@/components/editor/page-tasks";
import { listLinkedPages, type PageSummary } from "@/db/pages/page-queries";
import type { Page } from "@/db/schema";
import { listTasks } from "@/db/tasks/task-queries";
import {
  getLinkedPageIds,
  getLinkedTaskIds,
} from "@/lib/editor/blocks/block-ids";
import { schema } from "@/lib/editor/content";
import { getOutline } from "@/lib/editor/outline";

/**
 * The text of a page, to read and to write. In the trash, as a version, or while it is
 * locked, only to read.
 */
export async function PageText({
  page: { id, userId, content, revision, isLocked, deletedAt },
  pages,
  readOnly = false,
  ...taskProps
}: Omit<PageTasks, "pageId"> & {
  page: Page;
  /** All pages of the user. */
  pages: PageSummary[];
  readOnly?: boolean;
}) {
  const visibleIds = new Set(pages.map(({ id }) => id));
  const [linkedTasks, trashed] = await Promise.all([
    listTasks(userId, getLinkedTaskIds(content)),
    listLinkedPages(
      userId,
      getLinkedPageIds(content).filter((id) => !visibleIds.has(id)),
    ),
  ]);
  const links: Omit<ComponentProps<typeof LinksProvider>, "children"> = {
    pages: [
      ...pages.map(({ id, isFolder, title, icon }) => ({
        id,
        isFolder,
        title,
        icon,
        trashed: false,
      })),
      ...trashed,
    ],
    linkedTasks,
    lists: taskProps.lists,
    projects: taskProps.projects,
    columns: taskProps.columns,
    today: taskProps.today,
  };

  return (
    <LinksProvider {...links}>
      {readOnly || deletedAt ? (
        <PageContent content={content} {...taskProps} />
      ) : isLocked ? (
        <TextWithOutline
          entries={content ? getOutline(schema.nodeFromJSON(content)) : []}
        >
          <PageContent content={content} {...taskProps} canDoTasks />
        </TextWithOutline>
      ) : (
        <PageEditor
          id={id}
          revision={revision}
          content={content}
          {...taskProps}
        >
          <PageContent content={content} {...taskProps} />
        </PageEditor>
      )}
    </LinksProvider>
  );
}
