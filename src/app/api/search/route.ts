import type { NextRequest } from "next/server";

import { searchPages, type FoundPage } from "@/db/pages";
import { searchTasks, type ListedTask } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { containsWords, getSearchWords } from "@/lib/search";
import { getUser } from "@/lib/session";

const MAX_PAGES = 10;
const MAX_TASKS = 7;
// Read first, so that tasks with the words in their title can move to the top.
const TASK_CANDIDATES = 50;

export type FoundTask = Pick<
  ListedTask,
  "id" | "title" | "dueDate" | "repeat" | "doing" | "completedAt" | "page"
>;

export type SearchResponse = { pages: FoundPage[]; tasks: FoundTask[] };

/** Finds pages and tasks while the user types in the command menu. */
export async function GET(request: NextRequest): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  const words = getSearchWords(request.nextUrl.searchParams.get("q"));
  const { timeZone } = await getToday();
  const [pages, tasks] = await Promise.all([
    searchPages(user.id, words, MAX_PAGES),
    searchTasks(user.id, words, timeZone, TASK_CANDIDATES),
  ]);
  const inTitle = Map.groupBy(tasks, ({ title }) =>
    containsWords(title, words),
  );
  const best = [...(inTitle.get(true) ?? []), ...(inTitle.get(false) ?? [])];
  return Response.json(
    {
      pages,
      tasks: best
        .slice(0, MAX_TASKS)
        .map(({ id, title, dueDate, repeat, doing, completedAt, page }) => ({
          id,
          title,
          dueDate,
          repeat,
          doing,
          completedAt,
          page,
        })),
    } satisfies SearchResponse,
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
