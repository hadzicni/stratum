import Link from "next/link";
import { notFound } from "next/navigation";

import { PageContent } from "@/components/editor/page-content";
import { PageEditor } from "@/components/editor/page-editor";
import { PageHeader } from "@/components/page-header";
import { PageIcon } from "@/components/page-icon";
import { TrashedPageNotice } from "@/components/trashed-page-notice";
import { getPageTitle } from "@/lib/page-tree";
import { getUserPage, getUserPages } from "@/lib/pages";
import { requireUser } from "@/lib/session";
import { isId } from "@/lib/task-input";

export async function PageView({ id }: { id: string }) {
  const user = await requireUser();
  if (!isId(id)) {
    notFound();
  }
  const [page, pages] = await Promise.all([
    getUserPage(user.id, id),
    getUserPages(user.id),
  ]);
  if (!page) {
    notFound();
  }
  const { content, revision, deletedAt } = page;
  const inside = pages.filter(({ parentId }) => parentId === id);

  return (
    <article>
      {deletedAt && <TrashedPageNotice id={id} />}
      <PageHeader page={page} pages={pages} readOnly={!!deletedAt} />
      <div className="mt-5">
        {deletedAt ? (
          <PageContent content={content} />
        ) : (
          <PageEditor id={id} revision={revision} content={content}>
            <PageContent content={content} />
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
