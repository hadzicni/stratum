import { ListNav } from "@/components/list-nav";
import { listLists } from "@/db/lists";
import { requireUser } from "@/lib/session";

export async function UserLists() {
  const user = await requireUser();
  return <ListNav lists={await listLists(user.id)} />;
}
