import { DateSync } from "@/components/date-sync";
import { DayGroup, EmptyState } from "@/components/task-group";
import { TaskList } from "@/components/task-list";
import { listLists } from "@/db/lists";
import { listCompletedTasks } from "@/db/tasks";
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
    <div>
      <DateSync today={today} timeZone={storedTimeZone} />
      {days.size === 0 && (
        <EmptyState title="Nothing completed yet">
          Tasks you check off are kept here, day by day.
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
