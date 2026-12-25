import { deleteUnusedFiles } from "@/db/files";

const HOUR_MS = 60 * 60 * 1000;

/** Deletes files that no page has had for some days, for as long as the server runs. */
export function cleanUpHourly() {
  setInterval(async () => {
    try {
      const count = await deleteUnusedFiles();
      if (count > 0) {
        console.info(
          `Deleted ${count} unused ${count === 1 ? "file" : "files"}`,
        );
      }
    } catch (error) {
      console.error("Could not delete unused files", error);
    }
  }, HOUR_MS).unref();
}
