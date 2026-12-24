import { DateSync } from "@/components/date-sync";
import { TaskList } from "@/components/task-list";
import { listLists } from "@/db/lists";
import { searchTasks } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { getSearchWords } from "@/lib/search";
import { requireUser } from "@/lib/session";

const MAX_RESULTS = 100;

export async function SearchResults({ query }: { query: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const words = getSearchWords(query);
  const [tasks, lists] = await Promise.all([
    searchTasks(user.id, words, timeZone, MAX_RESULTS),
    listLists(user.id),
  ]);

  return (
    <div className="space-y-3">
      <DateSync today={today} timeZone={storedTimeZone} />
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {getSummary(words, tasks.length)}
      </p>
      <TaskList tasks={tasks} lists={lists} today={today} />
    </div>
  );
}

function getSummary(words: string[], count: number) {
  if (words.length === 0) {
    return "Finds open and completed tasks that contain all words.";
  }
  if (count === 0) {
    return "No tasks found.";
  }
  if (count === MAX_RESULTS) {
    return `Showing the first ${MAX_RESULTS} tasks. Add a word to narrow them down.`;
  }
  return count === 1 ? "1 task found." : `${count} tasks found.`;
}
