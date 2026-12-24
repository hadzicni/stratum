import { DateSync } from "@/components/date-sync";
import { Week } from "@/components/week";
import { listLists } from "@/db/lists";
import { countTasksAfter, listTasksOfDays } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { getShownWeek, groupByDay } from "@/lib/week";

/** The week that contains `day`, a date from the address. */
export async function WeekView({ day }: { day: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const days = getShownWeek(day, today);
  const from = days[0];
  const to = days[days.length - 1];
  const [tasks, lists, later] = await Promise.all([
    listTasksOfDays(user.id, { from, to }, today, timeZone),
    listLists(user.id),
    countTasksAfter(user.id, to),
  ]);

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Week
        days={groupByDay(tasks, days, today)}
        lists={lists}
        today={today}
        later={later}
      />
    </>
  );
}
