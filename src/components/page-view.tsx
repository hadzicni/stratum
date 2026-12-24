import { notFound } from "next/navigation";

import { PageContent } from "@/components/editor/page-content";
import { PageEditor } from "@/components/editor/page-editor";
import { PageHeader } from "@/components/page-header";
import { DateSync } from "@/components/date-sync";
import { PageTasksSummary } from "@/components/page-tasks-summary";
import { PagesInside } from "@/components/pages-inside";
import { TrashedPageNotice } from "@/components/trashed-page-notice";
import { listLists } from "@/db/lists";
import { listPageTasks } from "@/db/page-tasks";
import { getTaskIds } from "@/lib/editor/task-ids";
import { getUserPage, getUserPages } from "@/lib/pages";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { isId } from "@/lib/task-input";

export async function PageView({ id }: { id: string }) {
  const user = await requireUser();
  if (!isId(id)) {
    notFound();
  }
  const [page, pages, lists, { today, storedTimeZone }] = await Promise.all([
    getUserPage(user.id, id),
    getUserPages(user.id),
    listLists(user.id),
    getToday(),
  ]);
  if (!page) {
    notFound();
  }
  const { content, revision, deletedAt } = page;
  const tasks = await listPageTasks(user.id, id, getTaskIds(content));
  const taskProps = { tasks, lists, today };
  const inside = pages.filter(({ parentId }) => parentId === id);

  return (
    <article className="mx-auto max-w-2xl">
      <DateSync today={today} timeZone={storedTimeZone} />
      {deletedAt && <TrashedPageNotice id={id} />}
      <PageHeader page={page} pages={pages} readOnly={!!deletedAt} />
      <PageTasksSummary tasks={tasks} today={today} />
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
      {inside.length > 0 && <PagesInside id={id} pages={inside} />}
    </article>
  );
}
