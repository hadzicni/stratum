import Link from "next/link";
import { notFound } from "next/navigation";

import { PageContent } from "@/components/editor/page-content";
import { PageEditor } from "@/components/editor/page-editor";
import { PageHeader } from "@/components/page-header";
import { DateSync } from "@/components/date-sync";
import { PageIcon } from "@/components/page-icon";
import { TrashedPageNotice } from "@/components/trashed-page-notice";
import { listLists } from "@/db/lists";
import { listPageTasks } from "@/db/page-tasks";
import { getTaskIds } from "@/lib/editor/task-ids";
import { getPageTitle } from "@/lib/page-tree";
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
    <article>
      <DateSync today={today} timeZone={storedTimeZone} />
      {deletedAt && <TrashedPageNotice id={id} />}
      <PageHeader page={page} pages={pages} readOnly={!!deletedAt} />
      <div className="mt-5">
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
      </div>
      {inside.length > 0 && (
        <nav aria-label="Pages inside" className="mt-10">
          <h2 className="mb-1 text-sm font-medium text-muted-foreground">
            Pages inside
          </h2>
          <ul className="-mx-2">
            {inside.map((child) => (
              <li key={child.id}>
                <Link
                  href={`/pages/${child.id}`}
                  className="flex items-center gap-2.5 rounded-md px-2 py-1.5 font-medium transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"
                >
                  <PageIcon icon={child.icon} />
                  <span className="truncate">{getPageTitle(child)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </article>
  );
}
