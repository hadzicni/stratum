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
    return <p className="text-muted-foreground">The trash is empty.</p>;
  }
  return (
    <ul className="-mx-2">
      {pages.map((page) => (
        <TrashItem
          key={page.id}
          page={page}
          deletedOn={
            page.deletedOn === today
              ? "today"
              : formatDueDate(page.deletedOn, today)
          }
        />
      ))}
    </ul>
  );
}
