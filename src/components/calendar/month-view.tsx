import { Month } from "@/components/calendar/month";
import { DateSync } from "@/components/shared/date-sync";
import { listDayNotes } from "@/db/pages/day-notes";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { listTasksOfDays } from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getMonthDays, getShownMonth } from "@/lib/dates/month";
import { getToday } from "@/lib/dates/request-date";

/** A month from the address, in whole weeks. */
export async function MonthView({ month: wanted }: { month: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone, firstDay } = await getToday();
  const month = getShownMonth(wanted, today);
  const dates = getMonthDays(month, firstDay);
  const range = { from: dates[0], to: dates[dates.length - 1] };
  const [tasks, lists, projects, columns, notes] = await Promise.all([
    listTasksOfDays(user.id, range, today, timeZone),
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
    listDayNotes(user.id, range),
  ]);

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Month
        month={month}
        dates={dates}
        tasks={tasks}
        lists={lists}
        projects={projects}
        columns={columns}
        noteDays={notes.map(({ day }) => day)}
        today={today}
      />
    </>
  );
}
