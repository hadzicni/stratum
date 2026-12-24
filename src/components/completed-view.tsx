import { DateSync } from "@/components/date-sync";
import { EmptyLayer, TaskLayer } from "@/components/task-layer";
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
    <div>
      <DateSync today={today} timeZone={storedTimeZone} />
      {days.size === 0 && (
        <EmptyLayer title="Nothing completed yet">
          Tasks you check off are kept here, layer by layer.
        </EmptyLayer>
      )}
      {[...days].map(([date, dayTasks], index) => (
        <TaskLayer
          key={date}
          depth={index}
          title={date === today ? "Today" : formatDueDate(date, today)}
        >
          <TaskList tasks={dayTasks} lists={lists} today={today} hideDueDate />
        </TaskLayer>
      ))}
    </div>
  );
}
