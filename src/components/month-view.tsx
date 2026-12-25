import { DateSync } from "@/components/date-sync";
import { Month } from "@/components/month";
import { listDayNotes } from "@/db/day-notes";
import { listLists } from "@/db/lists";
import { listProjects } from "@/db/projects";
import { listColumns } from "@/db/statuses";
import { listTasksOfDays } from "@/db/tasks";
import { getMonthDays, getShownMonth } from "@/lib/month";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

/** A month from the address, in whole weeks. */
export async function MonthView({ month: wanted }: { month: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const month = getShownMonth(wanted, today);
  const dates = getMonthDays(month);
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
