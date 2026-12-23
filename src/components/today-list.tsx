import { io } from "next/cache";
import { cookies } from "next/headers";

import { TaskItem } from "@/components/task-item";
import { TimeZoneSync } from "@/components/time-zone-sync";
import { listTodayTasks } from "@/db/tasks";
import { requireUser } from "@/lib/session";
import { resolveTimeZone, TIME_ZONE_COOKIE, toDateString } from "@/lib/today";

export async function TodayList() {
  const user = await requireUser();
  const cookieStore = await cookies();
  const storedTimeZone = cookieStore.get(TIME_ZONE_COOKIE)?.value;
  const timeZone = resolveTimeZone(storedTimeZone);
  // Keeps the current date out of prerendered output.
  await io();
  const tasks = await listTodayTasks(
    user.id,
    toDateString(new Date(), timeZone),
    timeZone,
  );

  return (
    <>
      <TimeZoneSync current={storedTimeZone} />
      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">No tasks for today.</p>
      ) : (
        <ul className="divide-y">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              id={task.id}
              title={task.title}
              completed={task.completedAt !== null}
            />
          ))}
        </ul>
      )}
    </>
  );
}
