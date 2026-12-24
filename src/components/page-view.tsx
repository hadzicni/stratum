import { notFound } from "next/navigation";

import { PageContent } from "@/components/editor/page-content";
import { PageEditor } from "@/components/editor/page-editor";
import { LinksProvider } from "@/components/editor/links-context";
import { SaveStatus } from "@/components/editor/save-status";
import { PageHistoryLines } from "@/components/history-lines";
import { PageHeader } from "@/components/page-header";
import { PageLayout } from "@/components/page-layout";
import { DateSync } from "@/components/date-sync";
import { PageTasksSummary } from "@/components/page-tasks-summary";
import {
  FolderContents,
  LinkedFrom,
  PagesInside,
} from "@/components/pages-inside";
import { TrashedPageNotice } from "@/components/trashed-page-notice";
import { listLists } from "@/db/lists";
import { listPageTasks } from "@/db/page-tasks";
import { listBacklinks, listEditsInside, listLinkedPages } from "@/db/pages";
import {
  getLinkedPageIds,
  getLinkedTaskIds,
  getTaskIds,
} from "@/lib/editor/block-ids";
import { listColumns } from "@/db/statuses";
import { listTasks } from "@/db/tasks";
import { getUserPage, getUserPages } from "@/lib/pages";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { isId } from "@/lib/task-input";

export async function PageView({ id }: { id: string }) {
  const user = await requireUser();
  if (!isId(id)) {
    notFound();
  }
  const [page, pages, lists, columns, { today, timeZone, storedTimeZone }] =
    await Promise.all([
      getUserPage(user.id, id),
      getUserPages(user.id),
      listLists(user.id),
      listColumns(user.id),
      getToday(),
    ]);
  if (!page) {
    notFound();
  }
  const { content, revision, deletedAt } = page;
  const inside = pages.filter(({ parentId }) => parentId === id);
  const { createdAt, editedAt } = page;
  const history = { id, createdAt, editedAt, today, timeZone };
  if (page.isFolder) {
    const [backlinks, edits] = await Promise.all([
      listBacklinks(user.id, id),
      listEditsInside(user.id, id),
    ]);
    return (
      <PageLayout
        label="About this folder"
        details={<PageHistoryLines {...history} />}
        related={backlinks.length > 0 && <LinkedFrom pages={backlinks} />}
      >
        <DateSync today={today} timeZone={storedTimeZone} />
        {deletedAt && <TrashedPageNotice id={id} isFolder />}
        <PageHeader
          page={page}
          pages={pages}
          today={today}
          readOnly={!!deletedAt}
        />
        {!deletedAt && (
          <>
            <FolderContents
              id={id}
              pages={inside}
              edits={{ byId: edits, today, timeZone }}
            />
            <SaveStatus id={id} />
          </>
        )}
      </PageLayout>
    );
  }

  const visibleIds = new Set(pages.map(({ id }) => id));
  const [tasks, linkedTasks, trashed, backlinks] = await Promise.all([
    listPageTasks(user.id, id, getTaskIds(content)),
    listTasks(user.id, getLinkedTaskIds(content)),
    listLinkedPages(
      user.id,
      getLinkedPageIds(content).filter((id) => !visibleIds.has(id)),
    ),
    listBacklinks(user.id, id),
  ]);
  const linkedPages = [
    ...pages.map(({ id, isFolder, title, icon }) => ({
      id,
      isFolder,
      title,
      icon,
      trashed: false,
    })),
    ...trashed,
  ];
  const taskProps = { tasks, lists, columns, today };

  return (
    <PageLayout
      label="About this page"
      details={
        <>
          <PageHistoryLines {...history} />
          <PageTasksSummary tasks={tasks} today={today} />
        </>
      }
      related={
        <>
          {!deletedAt && <PagesInside id={id} pages={inside} />}
          {backlinks.length > 0 && <LinkedFrom pages={backlinks} />}
        </>
      }
    >
      <DateSync today={today} timeZone={storedTimeZone} />
      {deletedAt && <TrashedPageNotice id={id} isFolder={false} />}
      <PageHeader
        page={page}
        pages={pages}
        today={today}
        readOnly={!!deletedAt}
      />
      {/* Keeps its room without tasks, so that the text stays where it is when the first
          one is added. */}
      <div className="min-h-11 pt-2 pb-3">
        <PageTasksSummary tasks={tasks} today={today} className="xl:hidden" />
      </div>
      <LinksProvider
        pages={linkedPages}
        linkedTasks={linkedTasks}
        lists={lists}
        columns={columns}
        today={today}
      >
        {deletedAt ? (
          <PageContent content={content} {...taskProps} />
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
    </PageLayout>
  );
}
