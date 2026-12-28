import { notFound, redirect } from "next/navigation";

import { SaveStatus } from "@/components/editor/save-status";
import { PageHeader } from "@/components/pages/page-header";
import { PageLayout } from "@/components/pages/page-layout";
import { PageTasksSummary } from "@/components/pages/page-tasks-summary";
import { PageText } from "@/components/pages/page-text";
import {
  FolderContents,
  LinkedFrom,
  PagesInside,
} from "@/components/pages/pages-inside";
import { DateSync } from "@/components/shared/date-sync";
import {
  PageHistoryLines,
  PageLengthLine,
} from "@/components/shared/history-lines";
import { TrashedPageNotice } from "@/components/trash/trashed-page-notice";
import { listBacklinks, listEditsInside } from "@/db/pages/page-queries";
import { listPageTasks } from "@/db/pages/page-tasks";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import { schema } from "@/lib/editor/content";
import { isId } from "@/lib/id";
import { countWords } from "@/lib/pages/page-length";
import { getUserPage, getUserPages } from "@/lib/pages/pages";
import { SHOW_NOTES } from "@/lib/projects/project-notes";

export async function PageView({ id }: { id: string }) {
  const user = await requireUser();
  if (!isId(id)) {
    notFound();
  }
  const [
    page,
    pages,
    lists,
    projects,
    columns,
    { today, timeZone, storedTimeZone },
  ] = await Promise.all([
    getUserPage(user.id, id),
    getUserPages(user.id),
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
    getToday(),
  ]);
  if (!page) {
    notFound();
  }
  if (page.projectId) {
    redirect(`/projects/${page.projectId}?${SHOW_NOTES}`);
  }
  const { content, deletedAt } = page;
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

  const words = content ? countWords(schema.nodeFromJSON(content)) : 0;
  const [tasks, backlinks] = await Promise.all([
    listPageTasks(user.id, id, getTaskIds(content)),
    listBacklinks(user.id, id),
  ]);

  return (
    <PageLayout
      label="About this page"
      isWide={page.isWide}
      details={
        <>
          <PageHistoryLines {...history} />
          <PageLengthLine id={id} words={words} />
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
        words={words}
        readOnly={!!deletedAt}
      />
      {/* Keeps its room without tasks, so that the text stays where it is when the first
          one is added. */}
      <div className="min-h-11 pt-2 pb-3">
        <PageTasksSummary
          tasks={tasks}
          today={today}
          className="aside:hidden"
        />
      </div>
      <PageText
        page={page}
        pages={pages}
        tasks={tasks}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
      />
    </PageLayout>
  );
}
