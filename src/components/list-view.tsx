import { notFound } from "next/navigation";

import { DateSync } from "@/components/date-sync";
import { GroupedTasks } from "@/components/grouped-tasks";
import { ListHeader } from "@/components/list-header";
import { TaskForm } from "@/components/task-form";
import { EmptyState } from "@/components/task-group";
import { listLists } from "@/db/lists";
import { listTasksInList } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { isId } from "@/lib/task-input";

export async function ListView({ id }: { id: string }) {
  const user = await requireUser();
  const lists = await listLists(user.id);
  const list = lists.find((list) => list.id === id);
  if (!isId(id) || !list) {
    notFound();
  }
  const { today, timeZone, storedTimeZone } = await getToday();
  const tasks = await listTasksInList(user.id, id, today, timeZone);

  return (
    <div className="space-y-7">
      <DateSync today={today} timeZone={storedTimeZone} />
      <ListHeader id={id} name={list.name} />
      <TaskForm today={today} lists={lists} currentListId={id} />
      {tasks.length === 0 ? (
        <EmptyState title="No open tasks in this list">
          Tasks you add above belong to it right away.
        </EmptyState>
      ) : (
        <GroupedTasks tasks={tasks} lists={lists} today={today} hideList />
      )}
    </div>
  );
}
