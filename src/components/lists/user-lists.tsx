import { ListNav } from "@/components/lists/list-nav";
import { listLists } from "@/db/tasks/lists";
import { requireUser } from "@/lib/auth/session";

export async function UserLists() {
  const user = await requireUser();
  return <ListNav lists={await listLists(user.id)} />;
}
