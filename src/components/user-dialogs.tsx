import { CommandMenu } from "@/components/command-menu-dialog";
import { NewTaskDialog } from "@/components/new-task-dialog";
import { listLists } from "@/db/lists";
import { getUserPages } from "@/lib/pages";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

/** The dialogs that open from everywhere in the app. */
export async function UserDialogs() {
  const user = await requireUser();
  const [pages, lists, { today }] = await Promise.all([
    getUserPages(user.id),
    listLists(user.id),
    getToday(),
  ]);
  return (
    <>
      <CommandMenu pages={pages} lists={lists} today={today} />
      <NewTaskDialog lists={lists} today={today} />
    </>
  );
}
