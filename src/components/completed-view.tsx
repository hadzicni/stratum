import { DateSync } from "@/components/date-sync";
import { TaskList } from "@/components/task-list";
import { listLists } from "@/db/lists";
import { listCompletedTasks } from "@/db/tasks";
import { formatDueDate } from "@/lib/due-date";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

export async function CompletedView() {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const [tasks, lists] = await Promise.all([
    listCompletedTasks(user.id, timeZone),
    listLists(user.id),
  ]);
  const days = Map.groupBy(tasks, (task) => task.completedOn);

  return (
    <div className="space-y-8">
      <DateSync today={today} timeZone={storedTimeZone} />
      {days.size === 0 && (
        <p className="text-sm text-muted-foreground">No completed tasks yet.</p>
      )}
      {[...days].map(([date, dayTasks]) => (
        <section key={date} aria-labelledby={`completed-${date}`}>
          <h2 id={`completed-${date}`} className="text-sm font-medium">
            {date === today ? "Today" : formatDueDate(date, today)}
          </h2>
          <TaskList tasks={dayTasks} lists={lists} today={today} hideDueDate />
        </section>
      ))}
    </div>
  );
}
