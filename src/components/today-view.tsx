import { DateSync } from "@/components/date-sync";
import { TaskForm } from "@/components/task-form";
import { TaskList } from "@/components/task-list";
import { listTodayTasks } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

export async function TodayView() {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const tasks = await listTodayTasks(user.id, today, timeZone);

  return (
    <div className="space-y-6">
      <DateSync today={today} timeZone={storedTimeZone} />
      <TaskForm today={today} />
      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">No tasks for today.</p>
      ) : (
        <TaskList tasks={tasks} today={today} />
      )}
    </div>
  );
}
