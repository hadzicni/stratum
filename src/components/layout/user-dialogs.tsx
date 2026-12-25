import { CommandMenu } from "@/components/commands/command-menu-dialog";
import { GoToKeys } from "@/components/commands/go-to-keys";
import { ShortcutsDialog } from "@/components/commands/shortcuts";
import { RecentSync } from "@/components/layout/recent-sync";
import { WhatsNew } from "@/components/layout/whats-new";
import { NewProjectDialog } from "@/components/projects/new-project";
import { NewTaskDialog } from "@/components/tasks/new-task-dialog";
import { listRecent } from "@/db/account/recent";
import { listProjects } from "@/db/projects/projects";
import { listLists } from "@/db/tasks/lists";
import { listColumns } from "@/db/tasks/statuses";
import { requireUser } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";
import { getUserPages } from "@/lib/pages/pages";
import { version } from "@/lib/repository";

/** The dialogs that open from everywhere in the app. */
export async function UserDialogs() {
  const user = await requireUser();
  const [pages, lists, projects, columns, recent, { today }] =
    await Promise.all([
      getUserPages(user.id),
      listLists(user.id),
      listProjects(user.id),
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
        projects={projects}
        columns={columns}
        today={today}
        isAdmin={user.isAdmin}
      />
      <NewTaskDialog lists={lists} projects={projects} today={today} />
      <NewProjectDialog today={today} />
      <ShortcutsDialog />
      <GoToKeys pages={pages} />
      <WhatsNew version={version} />
    </>
  );
}
