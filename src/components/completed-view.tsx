import { DateSync } from "@/components/date-sync";
import { DoneStrips, STRIP_DAYS } from "@/components/done-strips";
import { EmptyState } from "@/components/empty-state";
import { DayGroup } from "@/components/task-group";
import { TaskList } from "@/components/task-list";
import { listLists } from "@/db/lists";
import { listColumns } from "@/db/statuses";
import { countCompletedByDay, listCompletedTasks } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { addDays } from "@/lib/week";

export async function CompletedView() {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const [tasks, lists, columns, counts] = await Promise.all([
    listCompletedTasks(user.id, timeZone),
    listLists(user.id),
    listColumns(user.id),
    countCompletedByDay(user.id, addDays(today, 1 - STRIP_DAYS), timeZone),
  ]);
  const days = Map.groupBy(tasks, (task) => task.completedOn);

  return (
    <div>
      <DateSync today={today} timeZone={storedTimeZone} />
      {days.size === 0 && (
        <EmptyState drawing="completed" title="Nothing completed yet">
          Tasks you check off are kept here, day by day.
        </EmptyState>
      )}
      {counts.size > 0 && (
        <DoneStrips
          counts={counts}
          listed={new Set(days.keys())}
          today={today}
        />
      )}
      {[...days].map(([date, dayTasks]) => (
        <DayGroup
          key={date}
          date={date}
          today={today} // The list ends at some point, maybe in the middle of a day.
          count={counts.get(date) ?? dayTasks.length}
        >
          <TaskList
            tasks={dayTasks}
            lists={lists}
            columns={columns}
            today={today}
            hideDueDate
          />
        </DayGroup>
      ))}
    </div>
  );
}
