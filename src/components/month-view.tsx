import { DateSync } from "@/components/date-sync";
import { Month } from "@/components/month";
import { listLists } from "@/db/lists";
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
  const [tasks, lists] = await Promise.all([
    listTasksOfDays(
      user.id,
      { from: dates[0], to: dates[dates.length - 1] },
      today,
      timeZone,
    ),
    listLists(user.id),
  ]);

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Month
        month={month}
        dates={dates}
        tasks={tasks}
        lists={lists}
        today={today}
      />
    </>
  );
}
