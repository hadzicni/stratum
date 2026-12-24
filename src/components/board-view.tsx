import { notFound } from "next/navigation";

import { Board } from "@/components/board";
import { DateSync } from "@/components/date-sync";
import { ListHeader } from "@/components/list-header";
import { NewTaskButton } from "@/components/new-task";
import { listLists } from "@/db/lists";
import { listBoardTasks } from "@/db/tasks";
import { DONE_DAYS } from "@/lib/board";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { addDays } from "@/lib/week";

/** The board with the tasks of one list, or with all of them. */
export async function BoardView({ listId }: { listId?: string }) {
  const user = await requireUser();
  const lists = await listLists(user.id);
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
      {list ? (
        <ListHeader id={list.id} name={list.name} />
      ) : (
        <header className="mb-3 flex items-center md:mb-2.5">
          <h1 className="mr-auto ml-1 text-lg font-semibold tracking-tight">
            Board
          </h1>
          <NewTaskButton />
        </header>
      )}
      <Board tasks={tasks} lists={lists} today={today} hideList={!!list} />
    </>
  );
}
