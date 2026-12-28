import { Review } from "@/components/calendar/review";
import { DateSync } from "@/components/shared/date-sync";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import {
  listCompletedTasksOfDays,
  listOpenTasksUntil,
} from "@/db/tasks/task-queries";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getReviewWeek } from "@/lib/dates/review";
import { addDays } from "@/lib/dates/week";

/** Looks back on the week that contains `day`, a date from the address. */
export async function ReviewView({ day }: { day: unknown }) {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone, firstDay } = await getToday();
  const week = getReviewWeek(day, today, firstDay);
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
