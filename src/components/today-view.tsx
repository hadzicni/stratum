import { DateSync } from "@/components/date-sync";
import { TaskForm } from "@/components/task-form";
import { TaskList } from "@/components/task-list";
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
    <div className="space-y-6">
      <DateSync today={today} timeZone={storedTimeZone} />
      <TaskForm today={today} lists={lists} />
      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">No tasks for today.</p>
      ) : (
        <TaskList tasks={tasks} lists={lists} today={today} hideDueDate />
      )}
    </div>
  );
}
