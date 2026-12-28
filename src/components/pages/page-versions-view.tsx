import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/pages/page-header";
import { PageLayout } from "@/components/pages/page-layout";
import { PageText } from "@/components/pages/page-text";
import { VersionNotice } from "@/components/pages/version-notice";
import { DateSync } from "@/components/shared/date-sync";
import { DayTag } from "@/components/shared/day-tag";
import { EmptyState } from "@/components/shared/empty-state";
import { ViewLink } from "@/components/shared/view-link";
import { buttonVariants } from "@/components/ui/button";
import { listPageTasks } from "@/db/pages/page-tasks";
import {
  getVersion,
  listVersions,
  type PageVersion,
} from "@/db/pages/page-versions";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { requireUser } from "@/lib/auth/session";
import { formatDueDate, formatMoment } from "@/lib/dates/due-date";
import { getToday } from "@/lib/dates/request-date";
import { formatTime, type Clock } from "@/lib/dates/today";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import { isId } from "@/lib/id";
import {
  describeWords,
  getVersionsHref,
  groupVersions,
} from "@/lib/pages/page-versions";
import { getUserPage, getUserPages } from "@/lib/pages/pages";
import { cn } from "@/lib/utils";

/** How the text of a page was before, to read and to bring back. */
export async function PageVersionsView({
  id,
  versionId,
}: {
  id: string;
  /** The part of the address, which may be anything. Without one, it is the latest. */
  versionId: string | string[] | undefined;
}) {
  const user = await requireUser();
  if (!isId(id)) {
    notFound();
  }
  const [
    page,
    pages,
    versions,
    lists,
    projects,
    columns,
    { today, timeZone, storedTimeZone, clock },
  ] = await Promise.all([
    getUserPage(user.id, id),
    getUserPages(user.id),
    listVersions(user.id, id),
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
    getToday(),
  ]);
  if (!page || page.isFolder || page.deletedAt) {
    notFound();
  }
  const index = Math.max(
    0,
    versions.findIndex(({ id }) => id === versionId),
  );
  const version =
    versions.length > 0
      ? await getVersion(user.id, id, versions[index].id)
      : undefined;
  const header = (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <PageHeader page={page} pages={pages} today={today} readOnly />
    </>
  );
  if (!version) {
    return (
      <PageLayout label="Versions" details={null} related={null}>
        {header}
        <div className="mt-8">
          <EmptyState drawing="nothing" title="No earlier versions yet">
            While you go on writing, Stratum keeps how this page was before.
          </EmptyState>
          <ViewLink
            href={`/pages/${id}`}
            className={buttonVariants({ className: "mt-5" })}
          >
            Back to the page
          </ViewLink>
        </div>
      </PageLayout>
    );
  }
  const tasks = await listPageTasks(user.id, id, getTaskIds(version.content));

  return (
    <PageLayout
      label="Versions"
      details={null}
      related={
        <VersionList
          pageId={id}
          versions={versions}
          currentId={version.id}
          today={today}
          timeZone={timeZone}
          clock={clock}
        />
      }
    >
      {header}
      <VersionNotice
        pageId={id}
        versionId={version.id}
        moment={formatMoment(version.editedAt, today, timeZone, clock)}
        olderId={versions[index + 1]?.id}
        newerId={versions[index - 1]?.id}
      />
      <PageText
        page={{ ...page, content: version.content }}
        pages={pages}
        // Those that were deleted since then come back with the version.
        tasks={tasks.map((task) => ({ ...task, deletedAt: null }))}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
        readOnly
      />
    </PageLayout>
  );
}

const rowClass =
  "flex items-baseline justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted aria-[current=true]:bg-muted aria-[current=true]:font-medium aside:rounded-md aside:py-1 aside:text-sm";

/** The versions of a page by their day, below the page as it is now. */
const VersionList = ({
  pageId,
  versions,
  currentId,
  today,
  timeZone,
  clock,
}: {
  pageId: string;
  versions: PageVersion[];
  currentId: string;
  today: string;
  timeZone: string;
  clock: Clock;
}) => (
  <nav
    aria-label="Versions"
    className="mt-10 border-t pt-6 aside:mt-0 aside:border-t-0 aside:pt-0"
  >
    <h2 className="mb-1.5 text-lg font-semibold tracking-tight aside:mb-1 aside:text-sm aside:font-medium aside:tracking-normal">
      Versions
    </h2>
    <ViewLink href={`/pages/${pageId}`} className={cn(rowClass, "-mx-2")}>
      Now
    </ViewLink>
    {groupVersions(versions, timeZone).map(([date, ofDay]) => (
      <section key={date} className="mt-4">
        <h3 className="mb-1 text-sm">
          <DayTag date={date}>
            {date === today ? "Today" : formatDueDate(date, today)}
          </DayTag>
        </h3>
        <ul className="-mx-2">
          {ofDay.map(({ id, editedAt, words }) => (
            <li key={id}>
              <Link
                href={getVersionsHref(pageId, id)}
                replace
                aria-current={id === currentId ? "true" : undefined}
                className={rowClass}
              >
                {formatTime(editedAt, timeZone, clock)}
                <span className="text-sm font-normal text-muted-foreground aside:text-xs">
                  {describeWords(words)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </nav>
);
