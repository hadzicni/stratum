import { DateSync } from "@/components/date-sync";
import { Review } from "@/components/review";
import { listLists } from "@/db/lists";
import { listProjects } from "@/db/projects";
import { listColumns } from "@/db/statuses";
import { listCompletedTasksOfDays, listOpenTasksUntil } from "@/db/tasks";
import { getToday } from "@/lib/request-date";
import { getReviewWeek } from "@/lib/review";
import { requireUser } from "@/lib/session";
import { addDays } from "@/lib/week";

/** Looks back on the week that contains `day`, a date from the address. */
export async function ReviewView({ day }: { day: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const week = getReviewWeek(day, today);
  const from = week[0];
  const to = week[week.length - 1];
  const [done, open, lists, projects, columns] = await Promise.all([
    listCompletedTasksOfDays(user.id, { from, to }, timeZone),
    listOpenTasksUntil(user.id, addDays(to, 7)),
    listLists(user.id),
    listProjects(user.id),
    listColumns(user.id),
  ]);

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <Review
        key={from}
        week={week}
        done={done}
        open={open}
        lists={lists}
        projects={projects}
        columns={columns}
        today={today}
      />
    </>
  );
}
