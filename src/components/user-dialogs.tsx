import { CommandMenu } from "@/components/command-menu-dialog";
import { GoToKeys } from "@/components/go-to-keys";
import { NewTaskDialog } from "@/components/new-task-dialog";
import { ShortcutsDialog } from "@/components/shortcuts";
import { WhatsNew } from "@/components/whats-new";
import { listLists } from "@/db/lists";
import { getUserPages } from "@/lib/pages";
import { version } from "@/lib/repository";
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
      <ShortcutsDialog />
      <GoToKeys pages={pages} />
      <WhatsNew version={version} />
    </>
  );
}
