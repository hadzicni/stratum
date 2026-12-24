import { DateSync } from "@/components/date-sync";
import { HighlightedText } from "@/components/highlighted-text";
import { PageIcon } from "@/components/page-icon";
import { TaskList } from "@/components/task-list";
import { ViewLink } from "@/components/view-link";
import { listLists } from "@/db/lists";
import { searchPages } from "@/db/pages";
import { searchTasks } from "@/db/tasks";
import { getPageTitle } from "@/lib/page-tree";
import { getToday } from "@/lib/request-date";
import { getSearchWords } from "@/lib/search";
import { requireUser } from "@/lib/session";

const MAX_RESULTS = 100;

export async function SearchResults({ query }: { query: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const words = getSearchWords(query);
  const [pages, tasks, lists] = await Promise.all([
    searchPages(user.id, words, MAX_RESULTS),
    searchTasks(user.id, words, timeZone, MAX_RESULTS),
    listLists(user.id),
  ]);

  return (
    <div className="space-y-8">
      <DateSync today={today} timeZone={storedTimeZone} />
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {getSummary(words, pages.length, tasks.length)}
      </p>
      {pages.length > 0 && (
        <section>
          <h2 className="mb-1.5 text-lg font-semibold tracking-tight">Pages</h2>
          <ul className="-mx-2">
            {pages.map(({ id, title, icon, excerpt }) => (
              <li key={id}>
                <ViewLink
                  href={`/pages/${id}`}
                  className="flex gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"
                >
                  <PageIcon icon={icon} className="mt-0.5" />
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
          <TaskList tasks={tasks} lists={lists} today={today} />
        </section>
      )}
    </div>
  );
}

function getSummary(words: string[], pages: number, tasks: number) {
  if (words.length === 0) {
    return "Finds pages, and open and completed tasks, that contain all words.";
  }
  const found = [count(pages, "page"), count(tasks, "task")].filter(Boolean);
  if (found.length === 0) {
    return "Nothing found. Try fewer or shorter words.";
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
