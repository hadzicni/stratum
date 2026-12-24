import { useState } from "react";
import { useRouter } from "next/navigation";

import { trashPagesAction } from "@/app/page-actions";
import { useOfferUndo } from "@/components/undo";
import { VIEW_CHANGE } from "@/components/view-link";
import {
  MAX_IMPORT_PAGES,
  MAX_IMPORT_SIZE,
} from "@/lib/markdown/import-limits";
import { getTiming, pause } from "@/lib/motion";
import { readFiles, TOO_MUCH } from "@/lib/read-files";

/** Returns functions that make pages of files, and offer to undo it. */
export function useImport() {
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const [importing, setImporting] = useState(false);

  async function importFiles(getFiles: () => Promise<File[]>) {
    setImporting(true);
    offerUndo(null);
    const [result] = await Promise.all([
      getFiles()
        .then(send)
        .catch(() => ({ error: "The import failed. Try again." })),
      // Long enough to see where the files went.
      pause(getTiming("travel")?.duration ?? 0),
    ]);
    setImporting(false);
    if ("error" in result) {
      offerUndo({ message: result.error });
      return;
    }
    const { count, ids, failed } = result;
    if (count > 0) {
      router.refresh();
    }
    // A single page, also one with others inside it, is what the user wants to see.
    if (ids.length === 1) {
      router.push(`/pages/${ids[0]}`, { transitionTypes: [VIEW_CHANGE] });
    }
    offerUndo({
      message: getMessage(count, failed),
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

  return { importFiles, chooseFiles, importing };
}

async function send(files: File[]): Promise<
  | {
      /** The number of new pages, without the folders. */
      count: number;
      /** The new pages at the top level. */
      ids: string[];
      /** The names of files that could not be read. */
      failed: string[];
    }
  | { error: string }
> {
  const texts = await readFiles(files);
  if ("error" in texts) {
    return texts;
  }
  // Only loaded when it is needed.
  const { planImport } = await import("@/lib/markdown/import");
  const { pages, failed } = await planImport(texts);
  const body = new Blob([JSON.stringify(pages)], { type: "application/json" });
  if (pages.length > MAX_IMPORT_PAGES || body.size > MAX_IMPORT_SIZE) {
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
  };
}

function getMessage(count: number, failed: string[]): string {
  const left =
    failed.length === 1
      ? `"${failed[0]}" is too long`
      : `${failed.length} files are too long`;
  if (count === 0) {
    return `${left} for a page`;
  }
  const done = `Imported ${count} ${count === 1 ? "page" : "pages"}`;
  return failed.length > 0 ? `${done}, but ${left}` : done;
}
