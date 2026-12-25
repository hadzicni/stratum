import { DateSync } from "@/components/date-sync";
import { Year } from "@/components/year";
import { countTasksByDay } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { getShownYear } from "@/lib/year";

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
