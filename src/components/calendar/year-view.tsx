import { Year } from "@/components/calendar/year";
import { DateSync } from "@/components/shared/date-sync";
import { countTasksByDay } from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getShownYear } from "@/lib/dates/year";

/** A year from the address. */
export async function YearView({ year: wanted }: { year: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const year = getShownYear(wanted, today);
  const counts = await countTasksByDay(
    user.id,
    { from: `${year}-01-01`, to: `${year}-12-31` },
    today,
    timeZone,
  );

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Year year={year} counts={counts} today={today} />
    </>
  );
}
