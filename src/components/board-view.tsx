import { notFound } from "next/navigation";

import { Board } from "@/components/board";
import { DateSync } from "@/components/date-sync";
import { listLists } from "@/db/lists";
import { listColumns } from "@/db/statuses";
import { listBoardTasks } from "@/db/tasks";
import { DONE_DAYS } from "@/lib/board";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { addDays } from "@/lib/week";

/** The board with the tasks of one list, or with all of them. */
export async function BoardView({ listId }: { listId?: string }) {
  const user = await requireUser();
  const [lists, columns] = await Promise.all([
    listLists(user.id),
    listColumns(user.id),
  ]);
  const list = lists.find(({ id }) => id === listId);
  if (listId && !list) {
    notFound();
  }
  const { today, timeZone, storedTimeZone } = await getToday();
  const tasks = await listBoardTasks(
    user.id,
    list?.id ?? null,
    addDays(today, 1 - DONE_DAYS),
    timeZone,
  );

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Board
        tasks={tasks}
        lists={lists}
        columns={columns}
        list={list}
        today={today}
      />
    </>
  );
}
