import { DateSync } from "@/components/date-sync";
import { DayGroup, EmptyState } from "@/components/task-group";
import { TaskList } from "@/components/task-list";
import { listLists } from "@/db/lists";
import { listUpcomingTasks } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

export async function UpcomingView() {
  const user = await requireUser();
  const { today, storedTimeZone } = await getToday();
  const [tasks, lists] = await Promise.all([
    listUpcomingTasks(user.id, today),
    listLists(user.id),
  ]);
  const days = Map.groupBy(tasks, (task) => task.dueDate);

  return (
    <div>
      <DateSync today={today} timeZone={storedTimeZone} />
      {days.size === 0 && (
        <EmptyState title="Nothing is planned after today">
          Tasks with a later date appear here, such as &ldquo;Call Anna
          tomorrow&rdquo;.
        </EmptyState>
      )}
      {[...days].map(([date, dayTasks]) => (
        <DayGroup key={date} date={date} today={today}>
          <TaskList tasks={dayTasks} lists={lists} today={today} hideDueDate />
        </DayGroup>
      ))}
    </div>
  );
}
