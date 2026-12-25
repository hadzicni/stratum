import { useState } from "react";
import { useRouter } from "next/navigation";

import { trashPagesAction } from "@/app/page-actions";
import { useOfferUndo } from "@/components/undo";
import { VIEW_CHANGE } from "@/components/view-link";
import {
  MAX_IMPORT_PAGES,
  MAX_IMPORT_SIZE,
} from "@/lib/markdown/import-limits";
import type { PlannedPage } from "@/lib/markdown/import";
import { getTiming, pause } from "@/lib/motion";
import { readFiles, TOO_MUCH } from "@/lib/read-files";

/** Returns functions that make pages of files, and offer to undo it. */
export function useImport() {
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const [importing, setImporting] = useState(false);
  /** How many of its images and files are there by now, such as "3 of 20". */
  const [progress, setProgress] = useState<string>();

  async function importFiles(getFiles: () => Promise<File[]>) {
    setImporting(true);
    offerUndo(null);
    const [result] = await Promise.all([
      getFiles()
        .then((files) => send(files, setProgress))
        .catch(() => ({ error: "The import failed. Try again." })),
      // Long enough to see where the files went.
      pause(getTiming("travel")?.duration ?? 0),
    ]);
    setImporting(false);
    setProgress(undefined);
    if ("error" in result) {
      offerUndo({ message: result.error });
      return;
    }
    const { count, ids, failed, problems } = result;
    if (count > 0) {
      router.refresh();
    }
    // A single page, also one with others inside it, is what the user wants to see.
    if (ids.length === 1) {
      router.push(`/pages/${ids[0]}`, { transitionTypes: [VIEW_CHANGE] });
    }
    offerUndo({
      message: getMessage(count, failed, problems),
      ...(count > 0 && {
        async undo() {
          await trashPagesAction(ids);
        },
      }),
    });
  }

  function chooseFiles() {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = ".md,.markdown,.txt,.zip";
    input.onchange = () => {
      const files = [...(input.files ?? [])];
      if (files.length > 0) {
        importFiles(async () => files);
      }
    };
    input.click();
  }

  return { importFiles, chooseFiles, importing, progress };
}

async function send(
  files: File[],
  onProgress: (progress: string) => void,
): Promise<
  | {
      /** The number of new pages, without the folders. */
      count: number;
      /** The new pages at the top level. */
      ids: string[];
      /** The names of files that could not be read. */
      failed: string[];
      /** Why images and files are missing. */
      problems: string[];
    }
  | { error: string }
> {
  const texts = await readFiles(files);
  if ("error" in texts) {
    return texts;
  }
  // Only loaded when it is needed.
  const [{ planImport }, { addPlannedFiles }] = await Promise.all([
    import("@/lib/markdown/import"),
    import("@/lib/import-files"),
  ]);
  const { pages: planned, files: attached, failed } = await planImport(texts);
  const toBody = (pages: PlannedPage[]) =>
    new Blob([JSON.stringify(pages)], { type: "application/json" });
  const isTooMuch = (body: Blob) => body.size > MAX_IMPORT_SIZE;
  // Before anything is sent.
  if (planned.length > MAX_IMPORT_PAGES || isTooMuch(toBody(planned))) {
    return { error: TOO_MUCH };
  }
  const count = new Set(attached.map(({ attachment }) => attachment)).size;
  const { pages, problems } = await addPlannedFiles(planned, attached, (done) =>
    onProgress(`${done} of ${count}`),
  );
  const body = toBody(pages);
  if (isTooMuch(body)) {
    return { error: TOO_MUCH };
  }
  if (pages.length > 0) {
    const response = await fetch("/api/import", { method: "POST", body });
    if (!response.ok) {
      throw new Error("Not imported.");
    }
  }
  return {
    count: pages.filter(({ isFolder }) => !isFolder).length,
    ids: pages.filter(({ parentId }) => !parentId).map(({ id }) => id),
    failed,
    problems,
  };
}

function getMessage(
  count: number,
  failed: string[],
  problems: string[],
): string {
  const left =
    failed.length === 1
      ? `"${failed[0]}" is too long`
      : `${failed.length} files are too long`;
  if (count === 0) {
    return `${left} for a page`;
  }
  const done = `Imported ${count} ${count === 1 ? "page" : "pages"}`;
  const message = failed.length > 0 ? `${done}, but ${left}` : done;
  return problems.length === 0
    ? message
    : `${message}. ${problems.length > 1 ? `${problems.length} files were not added. ` : ""}${problems[0]}`;
}
