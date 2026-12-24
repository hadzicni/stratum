import { DateSync } from "@/components/date-sync";
import { EmptyLayer, TaskLayer } from "@/components/task-layer";
import { TaskList } from "@/components/task-list";
import { listLists } from "@/db/lists";
import { listUpcomingTasks } from "@/db/tasks";
import { formatDueDate, isTomorrow } from "@/lib/due-date";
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
        <EmptyLayer title="Nothing is planned after today">
          Tasks with a later date appear here, such as &ldquo;Call Anna
          tomorrow&rdquo;.
        </EmptyLayer>
      )}
      {[...days].map(([date, dayTasks], index) => (
        <TaskLayer
          key={date}
          depth={index}
          title={
            isTomorrow(date, today) ? "Tomorrow" : formatDueDate(date, today)
          }
          detail={isTomorrow(date, today) && formatDueDate(date, today)}
        >
          <TaskList tasks={dayTasks} lists={lists} today={today} hideDueDate />
        </TaskLayer>
      ))}
    </div>
  );
}
