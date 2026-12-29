import { DateSync } from "@/components/shared/date-sync";
import { EmptyState } from "@/components/shared/empty-state";
import { GlideArea } from "@/components/shared/glide";
import { EmptyTrash } from "@/components/trash/empty-trash";
import { TrashItem } from "@/components/trash/trash-item";
import { TrashSetting } from "@/components/trash/trash-setting";
import { TrashedTasks } from "@/components/trash/trashed-tasks";
import { listTrash } from "@/db/pages/page-trash";
import { doesTrashExpire, listTrashedTasks } from "@/db/trash";
import { requireUser } from "@/lib/auth/session";
import { formatDueDate } from "@/lib/dates/due-date";
import { getToday } from "@/lib/dates/request-date";

export async function TrashView() {
  const user = await requireUser();
  const { today, timeZone, storedTimeZone } = await getToday();
  const [pages, tasks, expires] = await Promise.all([
    listTrash(user.id, timeZone),
    listTrashedTasks(user.id, timeZone),
    doesTrashExpire(user.id),
  ]);
  const getDay = (date: string) =>
    date === today ? "today" : formatDueDate(date, today);

  if (pages.length + tasks.length === 0) {
    return (
      <GlideArea>
        <DateSync today={today} timeZone={storedTimeZone} />
        <TrashSetting expires={expires} />
        <EmptyState drawing="trash" title="The trash is empty">
          A page you delete waits here, together with its tasks and the pages
          inside it. So does a task.
        </EmptyState>
      </GlideArea>
    );
  }
  const folders = pages.filter(({ isFolder }) => isFolder).length;
  const summary = [
    count(folders, "folder"),
    count(pages.length - folders, "page"),
    count(tasks.length, "task"),
  ].filter(Boolean);

  return (
    <GlideArea>
      <DateSync today={today} timeZone={storedTimeZone} />
      <TrashSetting expires={expires} />
      <EmptyTrash
        summary={summary.join(", ").replace(/, (?=[^,]*$)/, " and ")}
      />
      <div className="space-y-8">
        {pages.length > 0 && (
          <section aria-labelledby="trashed-pages" data-glide="trashed-pages">
            <h2
              id="trashed-pages"
              className="mb-2 text-lg font-semibold tracking-tight"
            >
              Pages
            </h2>
            <ul className="-mx-2 max-sm:space-y-2">
              {pages.map((page) => (
                <TrashItem
                  key={page.id}
                  page={page}
                  deletedDay={getDay(page.deletedOn)}
                />
              ))}
            </ul>
          </section>
        )}
        {tasks.length > 0 && (
          <section aria-labelledby="trashed-tasks" data-glide="trashed-tasks">
            <h2
              id="trashed-tasks"
              className="mb-2 text-lg font-semibold tracking-tight"
            >
              Tasks
            </h2>
            <TrashedTasks
              tasks={tasks.map((task) => ({
                ...task,
                deletedDay: getDay(task.deletedOn),
              }))}
            />
          </section>
        )}
      </div>
    </GlideArea>
  );
}

const count = (number: number, name: string) =>
  number > 0 && `${number} ${name}${number === 1 ? "" : "s"}`;
