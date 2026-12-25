import { deleteUnusedFiles } from "@/db/files/files";
import { deleteOldVersions } from "@/db/pages/page-versions";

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

/**
 * Deletes old versions of pages, and files that nothing has had for some days, for as long
 * as the server runs.
 */
export function cleanUpHourly() {
  setInterval(async () => {
    await cleanUp(
      { one: "old version of a page", many: "old versions of pages" },
      deleteOldVersions,
    );
    await cleanUp(
      { one: "unused file", many: "unused files" },
      deleteUnusedFiles,
    );
  }, HOUR_MS).unref();
}
