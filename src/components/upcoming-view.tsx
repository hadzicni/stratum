import { DateSync } from "@/components/date-sync";
import { TaskList } from "@/components/task-list";
import { listUpcomingTasks } from "@/db/tasks";
import { formatDueDate, isTomorrow } from "@/lib/due-date";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

export async function UpcomingView() {
  const user = await requireUser();
  const { today, storedTimeZone } = await getToday();
  const tasks = await listUpcomingTasks(user.id, today);
  const days = Map.groupBy(tasks, (task) => task.dueDate);

  return (
    <div className="space-y-8">
      <DateSync today={today} timeZone={storedTimeZone} />
      {days.size === 0 && (
        <p className="text-sm text-muted-foreground">No upcoming tasks.</p>
      )}
      {[...days].map(([date, dayTasks]) => (
        <section key={date} aria-labelledby={`day-${date}`}>
          <h2 id={`day-${date}`} className="text-sm font-medium">
            {isTomorrow(date, today) && "Tomorrow · "}
            {formatDueDate(date, today)}
          </h2>
          <TaskList tasks={dayTasks} today={today} />
        </section>
      ))}
    </div>
  );
}
