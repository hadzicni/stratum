import { EmptyState } from "@/components/empty-state";
import { TrashItem } from "@/components/trash-item";
import { listTrash } from "@/db/pages";
import { formatDueDate } from "@/lib/due-date";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

export async function TrashView() {
  const user = await requireUser();
  const { today, timeZone } = await getToday();
  const pages = await listTrash(user.id, timeZone);

  if (pages.length === 0) {
    return (
      <EmptyState drawing="trash" title="The trash is empty">
        A page you delete waits here, together with its tasks and the pages
        inside it.
      </EmptyState>
    );
  }
  return (
    <ul className="-mx-2 max-sm:space-y-2">
      {pages.map((page) => (
        <TrashItem
          key={page.id}
          page={page}
          deletedDay={
            page.deletedOn === today
              ? "today"
              : formatDueDate(page.deletedOn, today)
          }
        />
      ))}
    </ul>
  );
}
