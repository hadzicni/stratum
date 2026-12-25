import { CommandMenu } from "@/components/command-menu-dialog";
import { GoToKeys } from "@/components/go-to-keys";
import { NewTaskDialog } from "@/components/new-task-dialog";
import { RecentSync } from "@/components/recent-sync";
import { ShortcutsDialog } from "@/components/shortcuts";
import { WhatsNew } from "@/components/whats-new";
import { listLists } from "@/db/lists";
import { listRecent } from "@/db/recent";
import { listColumns } from "@/db/statuses";
import { getUserPages } from "@/lib/pages";
import { version } from "@/lib/repository";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";

/** The dialogs that open from everywhere in the app. */
export async function UserDialogs() {
  const user = await requireUser();
  const [pages, lists, columns, recent, { today }] = await Promise.all([
    getUserPages(user.id),
    listLists(user.id),
    listColumns(user.id),
    listRecent(user.id),
    getToday(),
  ]);
  return (
    <>
      <RecentSync recent={recent} />
      <CommandMenu
        pages={pages}
        lists={lists}
        columns={columns}
        today={today}
        isAdmin={user.isAdmin}
      />
      <NewTaskDialog lists={lists} today={today} />
      <ShortcutsDialog />
      <GoToKeys pages={pages} />
      <WhatsNew version={version} />
    </>
  );
}
