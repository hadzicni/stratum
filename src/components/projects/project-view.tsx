import { notFound } from "next/navigation";

import { Board } from "@/components/board/board";
import { PageText } from "@/components/pages/page-text";
import { LinkedFrom, PagesInside } from "@/components/pages/pages-inside";
import { DateSync } from "@/components/shared/date-sync";
import { listBacklinks } from "@/db/pages/page-queries";
import { listPageTasks } from "@/db/pages/page-tasks";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { countTasksByProject, listBoardTasks } from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { addDays } from "@/lib/dates/week";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import { getUserPage, getUserPages } from "@/lib/pages/pages";
import { getUserProjects } from "@/lib/projects/projects";
import { DONE_DAYS } from "@/lib/tasks/board";
import { getArrangement } from "@/lib/tasks/request-arrangement";

/** A project: the board with its tasks, next to its notes. */
export async function ProjectView({ id }: { id: string }) {
  const user = await requireUser();
  const projects = await getUserProjects(user.id);
  const project = projects.find((project) => project.id === id);
  const page = project && (await getUserPage(user.id, project.pageId));
  if (!project || !page) {
    notFound();
  }
  const { today, timeZone, storedTimeZone } = await getToday();
  const [lists, columns, pages, tasks, counts, pageTasks, backlinks] =
    await Promise.all([
      listLists(user.id),
      listColumns(user.id),
      getUserPages(user.id),
      listBoardTasks(
        user.id,
        { projectId: id },
        addDays(today, 1 - DONE_DAYS),
        timeZone,
      ),
      countTasksByProject(user.id),
      listPageTasks(user.id, page.id, getTaskIds(page.content)),
      listBacklinks(user.id, page.id),
    ]);
  const taskProps = { lists, projects, columns, today };

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Board
        {...taskProps}
        tasks={tasks}
        arrangement={await getArrangement()}
        project={{
          ...project,
          counts: counts.get(id) ?? { open: 0, done: 0 },
          notes: (
            <>
              <PageText
                {...taskProps}
                page={page}
                pages={pages}
                tasks={pageTasks}
              />
              <PagesInside
                id={page.id}
                pages={pages.filter(({ parentId }) => parentId === page.id)}
              />
              {backlinks.length > 0 && <LinkedFrom pages={backlinks} />}
            </>
          ),
        }}
      />
    </>
  );
}
