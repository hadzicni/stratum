import { DateSync } from "@/components/date-sync";
import { GroupedTasks } from "@/components/grouped-tasks";
import { TaskForm } from "@/components/task-form";
import { EmptyState } from "@/components/task-group";
import { listLists } from "@/db/lists";
import { listTodayTasks } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

export async function TodayView() {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const [tasks, lists] = await Promise.all([
    listTodayTasks(user.id, today, timeZone),
    listLists(user.id),
  ]);

  return (
    <div className="space-y-7">
      <DateSync today={today} timeZone={storedTimeZone} />
      <TaskForm today={today} lists={lists} />
      {tasks.length === 0 ? (
        <EmptyState title="Nothing is due today">
          Add a task above, or write one inside a page.
        </EmptyState>
      ) : (
        <GroupedTasks tasks={tasks} lists={lists} today={today} />
      )}
    </div>
  );
}
