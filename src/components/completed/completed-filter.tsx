import { FilterCompleted } from "@/components/completed/filter-completed";
import { listLists } from "@/db/tasks/lists";
import { requireUser } from "@/lib/auth/session";

/** Chooses of which lists the completed tasks are shown. */
export async function CompletedFilter() {
  const user = await requireUser();
  const lists = await listLists(user.id);
  return lists.length > 0 && <FilterCompleted lists={lists} />;
}
