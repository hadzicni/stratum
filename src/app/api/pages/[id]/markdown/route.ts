import { listFiles } from "@/db/files/files";
import { getPage, listLinkedPages } from "@/db/pages/page-queries";
import { listPageTasks } from "@/db/pages/page-tasks";
import { listLists } from "@/db/tasks/lists";
import { listTasks } from "@/db/tasks/task-queries";
import { getUser } from "@/lib/auth/session";
import {
  getFileIds,
  getLinkedPageIds,
  getLinkedTaskIds,
  getTaskIds,
} from "@/lib/editor/blocks/block-ids";
import { toArchiveResponse } from "@/lib/files/archive-response";
import { isId } from "@/lib/id";
import {
  createFilePaths,
  getRelativeLink,
  toAttachment,
  toFileName,
} from "@/lib/markdown/paths";
import { toTaskText } from "@/lib/markdown/task-text";
import { pageToMarkdown } from "@/lib/markdown/to-markdown";
import { getPageTitle } from "@/lib/pages/page-tree";

/** One page as a file of Markdown, or as an archive if it has images or files. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/pages/[id]/markdown">,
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
  const { content } = page;
  const tasks = await listPageTasks(user.id, id, getTaskIds(content));
  const [lists, linkedPages, linkedTasks, files] = await Promise.all([
    listLists(user.id),
    listLinkedPages(user.id, getLinkedPageIds(content)),
    listTasks(user.id, getLinkedTaskIds(content)),
    listFiles(user.id, [
      ...getFileIds(content),
      ...(page.coverId ? [page.coverId] : []),
      ...tasks.flatMap(({ files }) => files.map(({ id }) => id)),
    ]),
  ]);
  const title = getPageTitle(page);
  const name = toFileName(title);
  const { paths, getPath } = createFilePaths(files);
  const markdown = pageToMarkdown(
    { ...page, title },
    {
      getTask(blockId) {
        const task = tasks.find(
          (task) => task.blockId === blockId && !task.deletedAt,
        );
        return (
          task &&
          toTaskText(task, lists.find(({ id }) => id === task.listId)?.name)
        );
      },
      // The other pages are not in the file, so only their titles are.
      getPage(linkedId) {
        const linked = linkedPages.find(({ id }) => id === linkedId);
        return linked && { title: getPageTitle(linked) };
      },
      getTaskTitle: (linkedId) =>
        linkedTasks.find(({ id }) => id === linkedId)?.title,
      getFile(fileId) {
        const path = getPath(fileId);
        return path && getRelativeLink("", path);
      },
    },
  );
  if (paths.size > 0) {
    return toArchiveResponse(user.id, `${name}.zip`, {
      texts: { [`${name}.md`]: markdown },
      files: paths,
    });
  }
  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": toAttachment(`${name}.md`),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
