import { TargetIcon } from "lucide-react";

import { PageIcon } from "@/components/pages/page-icon";
import { HighlightedText } from "@/components/search/highlighted-text";
import { DateSync } from "@/components/shared/date-sync";
import { EmptyState } from "@/components/shared/empty-state";
import { ViewLink } from "@/components/shared/view-link";
import { TaskList } from "@/components/tasks/task-list";
import { searchPages, type FoundPage } from "@/db/pages/page-queries";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { searchTasks } from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getPageTitle } from "@/lib/pages/page-tree";
import { getSearchWords } from "@/lib/search";
import { cn } from "@/lib/utils";

const MAX_RESULTS = 100;

const isOfProject = ({ projectId }: FoundPage) => projectId !== null;

export async function SearchResults({ query }: { query: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const words = getSearchWords(query);
  const [pages, tasks, lists, projects, columns] = await Promise.all([
    searchPages(user.id, words, MAX_RESULTS),
    searchTasks(user.id, words, timeZone, MAX_RESULTS),
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
  ]);

  const found = pages.length + tasks.length;

  return (
    <div className="space-y-8">
      <DateSync today={today} timeZone={storedTimeZone} />
      <p
        aria-live="polite"
        className={cn(
          "text-sm text-muted-foreground",
          found === 0 && "sr-only",
        )}
      >
        {words.length > 0 &&
          getSummary(
            pages.filter(isOfProject).length,
            pages.filter((page) => !isOfProject(page)).length,
            tasks.length,
          )}
      </p>
      {words.length === 0 ? (
        <EmptyState drawing="search" title="Find anything">
          Projects, pages, and open and completed tasks, that contain all of
          your words.
        </EmptyState>
      ) : (
        found === 0 && (
          <EmptyState drawing="nothing" title="Nothing found">
            Try fewer or shorter words.
          </EmptyState>
        )
      )}
      {[
        { title: "Projects", found: pages.filter(isOfProject) },
        { title: "Pages", found: pages.filter((page) => !isOfProject(page)) },
      ].map(
        ({ title, found }) =>
          found.length > 0 && (
            <section key={title}>
              <h2 className="mb-1.5 text-lg font-semibold tracking-tight">
                {title}
              </h2>
              <ul className="-mx-2">
                {found.map(
                  ({ id, projectId, isFolder, title, icon, excerpt }) => (
                    <li key={id}>
                      <ViewLink
                        href={
                          projectId && !excerpt
                            ? `/projects/${projectId}`
                            : `/pages/${id}`
                        }
                        className="flex gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"
                      >
                        {projectId && !icon ? (
                          <TargetIcon className="mt-0.5" />
                        ) : (
                          <PageIcon
                            icon={icon}
                            isFolder={isFolder}
                            className="mt-0.5"
                          />
                        )}
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            <HighlightedText
                              text={getPageTitle({ title })}
                              words={words}
                            />
                          </span>
                          {excerpt && (
                            <span className="line-clamp-2 text-sm text-muted-foreground">
                              <HighlightedText text={excerpt} words={words} />
                            </span>
                          )}
                        </span>
                      </ViewLink>
                    </li>
                  ),
                )}
              </ul>
            </section>
          ),
      )}
      {tasks.length > 0 && (
        <section>
          <h2 className="mb-1.5 text-lg font-semibold tracking-tight">Tasks</h2>
          <TaskList
            tasks={tasks}
            lists={lists}
            projects={projects}
            columns={columns}
            today={today}
          />
        </section>
      )}
    </div>
  );
}

function getSummary(projects: number, pages: number, tasks: number) {
  const found = [
    count(projects, "project"),
    count(pages, "page"),
    count(tasks, "task"),
  ].filter(Boolean);
  if (found.length === 0) {
    return "Nothing found.";
  }
  return `${new Intl.ListFormat("en-GB").format(found)} found.`;
}

function count(number: number, name: string) {
  if (number === 0) {
    return "";
  }
  const more = number === MAX_RESULTS ? "The first " : "";
  return `${more}${number} ${name}${number === 1 ? "" : "s"}`;
}
