import type { JSONContent } from "@tiptap/core";

import type { FoundTask } from "@/app/api/search/route";
import { listPageTasks } from "@/db/page-tasks";
import { getPage, listLinkedPages, type LinkedPage } from "@/db/pages";
import type { Task } from "@/db/schema";
import { listTasks } from "@/db/tasks";
import { getBeginning } from "@/lib/editor/beginning";
import {
  getLinkedPageIds,
  getLinkedTaskIds,
  getTaskIds,
} from "@/lib/editor/block-ids";
import { getToday } from "@/lib/request-date";
import { getUser } from "@/lib/session";
import { isId } from "@/lib/task-input";
import { toFoundTask } from "@/lib/to-found-task";

/** A task in the text of a preview, found by its block. */
export type PreviewTask = Pick<
  Task,
  "blockId" | "title" | "dueDate" | "statusId" | "completedAt"
>;

export type PagePreview = {
  title: string;
  icon: string | null;
  /** The first blocks. Null if the page has no text. */
  content: JSONContent | null;
  tasks: PreviewTask[];
  linkedPages: LinkedPage[];
  linkedTasks: FoundTask[];
  today: string;
};

/** The beginning of a page, for the preview of a link to it. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/pages/[id]/preview">,
): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  const page = isId(id) ? await getPage(user.id, id) : undefined;
  if (!page) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  const content = getBeginning(page.content);
  const taskIds = getTaskIds(content);
  const [{ today }, tasks, linkedPages, linkedTasks] = await Promise.all([
    getToday(),
    taskIds.length > 0 ? listPageTasks(user.id, id, taskIds) : [],
    listLinkedPages(user.id, getLinkedPageIds(content)),
    listTasks(user.id, getLinkedTaskIds(content)),
  ]);
  return Response.json(
    {
      title: page.title,
      icon: page.icon,
      content,
      tasks: tasks
        .filter(
          ({ blockId, deletedAt }) =>
            !deletedAt && blockId && taskIds.includes(blockId),
        )
        .map(({ blockId, title, dueDate, statusId, completedAt }) => ({
          blockId,
          title,
          dueDate,
          statusId,
          completedAt,
        })),
      linkedPages,
      linkedTasks: linkedTasks.map(toFoundTask),
      today,
    } satisfies PagePreview,
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
