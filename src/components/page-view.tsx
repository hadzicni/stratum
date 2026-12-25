import { notFound, redirect } from "next/navigation";

import { SaveStatus } from "@/components/editor/save-status";
import { PageHistoryLines } from "@/components/history-lines";
import { PageHeader } from "@/components/page-header";
import { PageLayout } from "@/components/page-layout";
import { DateSync } from "@/components/date-sync";
import { PageTasksSummary } from "@/components/page-tasks-summary";
import { PageText } from "@/components/page-text";
import {
  FolderContents,
  LinkedFrom,
  PagesInside,
} from "@/components/pages-inside";
import { TrashedPageNotice } from "@/components/trashed-page-notice";
import { listLists } from "@/db/lists";
import { listProjects } from "@/db/projects";
import { listPageTasks } from "@/db/page-tasks";
import { listBacklinks, listEditsInside } from "@/db/pages";
import { getTaskIds } from "@/lib/editor/block-ids";
import { listColumns } from "@/db/statuses";
import { getUserPage, getUserPages } from "@/lib/pages";
import { SHOW_NOTES } from "@/lib/project-notes";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { isId } from "@/lib/task-input";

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

  const [tasks, backlinks] = await Promise.all([
    listPageTasks(user.id, id, getTaskIds(content)),
    listBacklinks(user.id, id),
  ]);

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
