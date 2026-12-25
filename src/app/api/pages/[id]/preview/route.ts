import type { JSONContent } from "@tiptap/core";

import {
  getPage,
  listInside,
  listLinkedPages,
  type LinkedPage,
} from "@/db/pages/page-queries";
import { listPageTasks } from "@/db/pages/page-tasks";
import type { Page, Task } from "@/db/schema";
import { listTasks } from "@/db/tasks/task-queries";
import { getUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getBeginning } from "@/lib/editor/beginning";
import {
  getLinkedPageIds,
  getLinkedTaskIds,
  getTaskIds,
} from "@/lib/editor/blocks/block-ids";
import { isId } from "@/lib/id";
import { toFoundTask, type FoundTask } from "@/lib/tasks/to-found-task";

/** A task in the text of a preview, found by its block. */
export type PreviewTask = Pick<
  Task,
  "blockId" | "title" | "dueDate" | "dueTime" | "statusId" | "completedAt"
>;

export type PagePreview = {
  title: string;
  icon: string | null;
  /** The first of what is in a folder. Null for a page. */
  inside: Pick<Page, "id" | "isFolder" | "title" | "icon">[] | null;
  /** The first blocks. Null if the page has no text. */
  content: JSONContent | null;
  tasks: PreviewTask[];
  linkedPages: LinkedPage[];
  linkedTasks: FoundTask[];
  today: string;
};

const MAX_INSIDE = 8;

/** The beginning of a page or folder, for the preview of a link to it. */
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
  const [{ today }, tasks, linkedPages, linkedTasks, inside] =
    await Promise.all([
      getToday(),
      taskIds.length > 0 ? listPageTasks(user.id, id, taskIds) : [],
      listLinkedPages(user.id, getLinkedPageIds(content)),
      listTasks(user.id, getLinkedTaskIds(content)),
      page.isFolder ? listInside(user.id, id, MAX_INSIDE) : null,
    ]);
  return Response.json(
    {
      title: page.title,
      icon: page.icon,
      inside:
        inside?.map(({ id, isFolder, title, icon }) => ({
          id,
          isFolder,
          title,
          icon,
        })) ?? null,
      content,
      tasks: tasks
        .filter(
          ({ blockId, deletedAt }) =>
            !deletedAt && blockId && taskIds.includes(blockId),
        )
        .map(({ blockId, title, dueDate, dueTime, statusId, completedAt }) => ({
          blockId,
          title,
          dueDate,
          dueTime,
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
