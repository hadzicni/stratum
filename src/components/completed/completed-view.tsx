import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";

import { DoneStrips, STRIP_DAYS } from "@/components/completed/done-strips";
import { DayGroup } from "@/components/completed/task-group";
import { DateSync } from "@/components/shared/date-sync";
import { EmptyState } from "@/components/shared/empty-state";
import { GlideArea } from "@/components/shared/glide";
import { TaskList } from "@/components/tasks/task-list";
import { Button } from "@/components/ui/button";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import {
  countCompletedByDay,
  listCompletedTasks,
} from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { addDays } from "@/lib/dates/week";
import { parseFilter } from "@/lib/tasks/board-filter";
import {
  COMPLETED_STEP,
  getCompletedHref,
  parseShown,
} from "@/lib/tasks/completed";

type Param = string | string[] | undefined;

export async function CompletedView({
  list,
  show,
}: {
  /** The parts of the address, which may be anything. */
  list: Param;
  show: Param;
}) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const [lists, projects, columns] = await Promise.all([
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
  ]);
  const listIds = parseFilter(
    { get: (name) => (name === "list" && list ? String(list) : null) },
    { lists },
  ).lists;
  const shown = parseShown(show);
  // One more says whether there are others.
  const found = await listCompletedTasks(user.id, timeZone, shown + 1, listIds);
  const tasks = found.slice(0, shown);
  const days = Map.groupBy(tasks, (task) => task.completedOn);
  const stripStart = addDays(today, 1 - STRIP_DAYS);
  const firstDay = tasks.at(-1)?.completedOn ?? today;
  const counts = await countCompletedByDay(
    user.id,
    firstDay < stripStart ? firstDay : stripStart,
    timeZone,
    listIds,
  );

  const stripCounts = new Map(
    [...counts].filter(([date]) => date >= stripStart),
  );

  return (
    <GlideArea>
      <DateSync today={today} timeZone={storedTimeZone} />
      {days.size === 0 && (
        <EmptyState
          drawing="completed"
          title={
            listIds.length > 0
              ? "Nothing here with this filter"
              : "Nothing completed yet"
          }
        >
          Tasks you check off are kept here, day by day.
        </EmptyState>
      )}
      {stripCounts.size > 0 && (
        <DoneStrips
          counts={stripCounts}
          listed={new Set(days.keys())}
          today={today}
        />
      )}
      {[...days].map(([date, dayTasks]) => (
        <DayGroup
          key={date}
          date={date}
          today={today}
          // The list may end in the middle of a day.
          count={counts.get(date) ?? dayTasks.length}
        >
          <TaskList
            tasks={dayTasks}
            lists={lists}
            projects={projects}
            columns={columns}
            today={today}
            hideDueDate
          />
        </DayGroup>
      ))}
      {found.length > shown && (
        <div className="mt-4 flex justify-center border-t pt-6">
          <Button
            variant="ghost"
            nativeButton={false}
            render={
              <Link
                href={getCompletedHref(listIds, shown + COMPLETED_STEP)}
                replace
                scroll={false}
              />
            }
          >
            <ChevronDownIcon />
            Show more
          </Button>
        </div>
      )}
    </GlideArea>
  );
}
