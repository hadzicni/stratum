import { notFound } from "next/navigation";

import { Board } from "@/components/board/board";
import { DateSync } from "@/components/shared/date-sync";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { listBoardTasks } from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { addDays } from "@/lib/dates/week";
import { DONE_DAYS } from "@/lib/tasks/board";
import { getArrangement } from "@/lib/tasks/request-arrangement";

/** The board with the tasks of one list, or with all of them. */
export async function BoardView({ listId }: { listId?: string }) {
  const user = await requireUser();
  const [lists, projects, columns] = await Promise.all([
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
  ]);
  const list = lists.find(({ id }) => id === listId);
  if (listId && !list) {
    notFound();
  }
  const { today, timeZone, storedTimeZone } = await getToday();
  const tasks = await listBoardTasks(
    user.id,
    { listId: list?.id },
    addDays(today, 1 - DONE_DAYS),
    timeZone,
  );

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Board
        tasks={tasks}
        lists={lists}
        projects={projects}
        columns={columns}
        list={list}
        arrangement={await getArrangement()}
        today={today}
      />
    </>
  );
}
