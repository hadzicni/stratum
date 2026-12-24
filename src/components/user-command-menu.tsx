import { CommandMenu } from "@/components/command-menu-dialog";
import { listLists } from "@/db/lists";
import { getUserPages } from "@/lib/pages";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

export async function UserCommandMenu() {
  const user = await requireUser();
  const [pages, lists, { today }] = await Promise.all([
    getUserPages(user.id),
    listLists(user.id),
    getToday(),
  ]);
  return <CommandMenu pages={pages} lists={lists} today={today} />;
}
