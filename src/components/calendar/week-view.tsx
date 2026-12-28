import { Week } from "@/components/calendar/week";
import { DateSync } from "@/components/shared/date-sync";
import { listDayNotes } from "@/db/pages/day-notes";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { countTasksAfter, listTasksOfDays } from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getShownWeek } from "@/lib/dates/week";

/** The week that contains `day`, a date from the address. */
export async function WeekView({ day }: { day: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone, firstDay } = await getToday();
  const dates = getShownWeek(day, today, firstDay);
  const from = dates[0];
  const to = dates[dates.length - 1];
  const [tasks, lists, projects, columns, later, notes] = await Promise.all([
    listTasksOfDays(user.id, { from, to }, today, timeZone),
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
    countTasksAfter(user.id, to),
    listDayNotes(user.id, { from, to }),
  ]);

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Week
        dates={dates}
        tasks={tasks}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
        later={later}
        notes={notes}
      />
    </>
  );
}
