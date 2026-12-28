import { deleteExpiredSessions } from "@/db/account/account";
import { deleteOldLog } from "@/db/admin/admin-log";
import { deleteUnusedFiles } from "@/db/files/files";
import { deleteOldVersions } from "@/db/pages/page-versions";
import { deleteOldTemplates } from "@/db/pages/templates";
import { deleteOldProjects } from "@/db/projects/projects";
import { deleteExpiredTrash } from "@/db/trash";

const HOUR_MS = 60 * 60 * 1000;

async function cleanUp(
  what: { one: string; many: string },
  remove: () => Promise<number>,
) {
  try {
    const count = await remove();
    if (count > 0) {
      console.info(`Deleted ${count} ${count === 1 ? what.one : what.many}`);
    }
  } catch (error) {
    console.error(`Could not delete ${what.many}`, error);
  }
}

/** Deletes everything that nobody needs anymore. */
export async function cleanUpAll() {
  await cleanUp({ one: "old trash", many: "old trashes" }, deleteExpiredTrash);
  await cleanUp(
    { one: "old version of a page", many: "old versions of pages" },
    deleteOldVersions,
  );
  await cleanUp(
    { one: "deleted template", many: "deleted templates" },
    deleteOldTemplates,
  );
  await cleanUp(
    { one: "deleted project", many: "deleted projects" },
    deleteOldProjects,
  );
  await cleanUp(
    { one: "expired session", many: "expired sessions" },
    deleteExpiredSessions,
  );
  await cleanUp(
    { one: "old entry of the admin log", many: "old entries of the admin log" },
    deleteOldLog,
  );
  // Last, for the files of what is gone now.
  await cleanUp(
    { one: "unused file", many: "unused files" },
    deleteUnusedFiles,
  );
}

/** Does so for as long as the server runs. */
export function cleanUpHourly() {
  setInterval(cleanUpAll, HOUR_MS).unref();
}
