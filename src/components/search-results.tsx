import { DateSync } from "@/components/date-sync";
import { EmptyState } from "@/components/empty-state";
import { HighlightedText } from "@/components/highlighted-text";
import { PageIcon } from "@/components/page-icon";
import { TaskList } from "@/components/task-list";
import { ViewLink } from "@/components/view-link";
import { listLists } from "@/db/lists";
import { listColumns } from "@/db/statuses";
import { searchPages } from "@/db/pages";
import { searchTasks } from "@/db/tasks";
import { getPageTitle } from "@/lib/page-tree";
import { getToday } from "@/lib/request-date";
import { getSearchWords } from "@/lib/search";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

const MAX_RESULTS = 100;

export async function SearchResults({ query }: { query: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const words = getSearchWords(query);
  const [pages, tasks, lists, columns] = await Promise.all([
    searchPages(user.id, words, MAX_RESULTS),
    searchTasks(user.id, words, timeZone, MAX_RESULTS),
    listLists(user.id),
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
        {words.length > 0 && getSummary(pages.length, tasks.length)}
      </p>
      {words.length === 0 ? (
        <EmptyState drawing="search" title="Find anything">
          Pages, and open and completed tasks, that contain all of your words.
        </EmptyState>
      ) : (
        found === 0 && (
          <EmptyState drawing="nothing" title="Nothing found">
            Try fewer or shorter words.
          </EmptyState>
        )
      )}
      {pages.length > 0 && (
        <section>
          <h2 className="mb-1.5 text-lg font-semibold tracking-tight">Pages</h2>
          <ul className="-mx-2">
            {pages.map(({ id, isFolder, title, icon, excerpt }) => (
              <li key={id}>
                <ViewLink
                  href={`/pages/${id}`}
                  className="flex gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"
                >
                  <PageIcon
                    icon={icon}
                    isFolder={isFolder}
                    className="mt-0.5"
                  />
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
            ))}
          </ul>
        </section>
      )}
      {tasks.length > 0 && (
        <section>
          <h2 className="mb-1.5 text-lg font-semibold tracking-tight">Tasks</h2>
          <TaskList
            tasks={tasks}
            lists={lists}
            columns={columns}
            today={today}
          />
        </section>
      )}
    </div>
  );
}

function getSummary(pages: number, tasks: number) {
  const found = [count(pages, "page"), count(tasks, "task")].filter(Boolean);
  if (found.length === 0) {
    return "Nothing found.";
  }
  return `${found.join(" and ")} found.`;
}

function count(number: number, name: string) {
  if (number === 0) {
    return "";
  }
  const more = number === MAX_RESULTS ? "The first " : "";
  return `${more}${number} ${name}${number === 1 ? "" : "s"}`;
}
