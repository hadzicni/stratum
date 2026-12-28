import { useState } from "react";
import { useRouter } from "next/navigation";

import { undoImportAction } from "@/actions/pages";
import { useOfferUndo } from "@/components/shared/undo";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import { readFiles, TOO_MUCH } from "@/lib/files/read-files";
import type { PlannedPage } from "@/lib/markdown/import";
import {
  MAX_IMPORT_PAGES,
  MAX_IMPORT_SIZE,
  MAX_IMPORT_TASKS,
} from "@/lib/markdown/import-limits";
import type { ImportedIds, NewImport } from "@/lib/markdown/new-import";
import { getTiming, pause } from "@/lib/motion/motion";

/** Returns functions that import files, and offer to undo it. */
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
    const { counts, imported } = result;
    const isEmpty = !counts.pages && !counts.projects && !counts.tasks;
    if (!isEmpty) {
      router.refresh();
    }
    // A single page, also one with others inside it, is what the user wants to see.
    if (imported.pageIds.length === 1 && !counts.projects && !counts.tasks) {
      router.push(`/pages/${imported.pageIds[0]}`, {
        transitionTypes: [VIEW_CHANGE],
      });
    }
    offerUndo({
      message: getMessage(result),
      ...(!isEmpty && {
        async undo() {
          await undoImportAction(imported);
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

type Result = {
  /** How much there is now, without folders and the notes of projects. */
  counts: { pages: number; projects: number; tasks: number };
  imported: ImportedIds;
  /** The names of files that could not be read. */
  failed: string[];
  /** Why something is missing. */
  problems: string[];
};

async function send(
  files: File[],
  onProgress: (progress: string) => void,
): Promise<Result | { error: string }> {
  const texts = await readFiles(files);
  if ("error" in texts) {
    return texts;
  }
  // Only loaded when it is needed.
  const [{ planImport }, { addPlannedFiles }] = await Promise.all([
    import("@/lib/markdown/import"),
    import("@/lib/files/import-files"),
  ]);
  const { files: attached, failed, ...planned } = await planImport(texts);
  const { projects, lists, statuses } = planned;
  const toBody = ({
    pages,
    tasks,
  }: Pick<NewImport<PlannedPage>, "pages" | "tasks">) => {
    const body: NewImport<PlannedPage> = {
      pages,
      projects,
      lists,
      statuses,
      tasks,
    };
    return new Blob([JSON.stringify(body)], { type: "application/json" });
  };
  const isTooMuch = (body: Blob) => body.size > MAX_IMPORT_SIZE;
  // Before anything is sent.
  if (
    planned.pages.length > MAX_IMPORT_PAGES ||
    planned.tasks.length > MAX_IMPORT_TASKS ||
    isTooMuch(toBody(planned))
  ) {
    return { error: TOO_MUCH };
  }
  const count = new Set(attached.map(({ attachment }) => attachment)).size;
  const { pages, tasks, problems } = await addPlannedFiles(
    planned,
    attached,
    (done) => onProgress(`${done} of ${count}`),
  );
  const body = toBody({ pages, tasks });
  if (isTooMuch(body)) {
    return { error: TOO_MUCH };
  }
  let added: Pick<ImportedIds, "listIds" | "statusIds"> = {
    listIds: [],
    statusIds: [],
  };
  if (pages.length > 0 || tasks.length > 0) {
    const response = await fetch("/api/import", { method: "POST", body });
    if (!response.ok) {
      throw new Error("Not imported.");
    }
    added = await response.json();
  }
  return {
    counts: {
      pages: pages.filter(({ isFolder }) => !isFolder).length - projects.length,
      projects: projects.length,
      tasks: tasks.length,
    },
    imported: {
      ...added,
      pageIds: pages.flatMap(({ id, parentId }) => (parentId ? [] : id)),
      projectIds: projects.map(({ id }) => id),
      taskIds: tasks.flatMap(({ id, pageId }) => (pageId ? [] : id)),
    },
    failed,
    problems: [...planned.problems, ...problems],
  };
}

function getMessage({ counts, failed, problems }: Result): string {
  const parts = [
    toCount(counts.pages, "page"),
    toCount(counts.projects, "project"),
    toCount(counts.tasks, "task"),
  ].filter((part) => part !== undefined);
  const left =
    failed.length === 1
      ? `"${failed[0]}" is too long`
      : `${failed.length} files are too long`;
  const done =
    parts.length > 0 &&
    `Imported ${new Intl.ListFormat("en-GB").format(parts)}`;
  const message = !done
    ? failed.length > 0
      ? `${left} for a page`
      : "Nothing was imported"
    : failed.length > 0
      ? `${done}, but ${left}`
      : done;
  return problems.length === 0
    ? message
    : `${message}. ${problems.length > 1 ? `${problems.length} things are missing. ` : ""}${problems[0]}`;
}

const toCount = (count: number, name: string) =>
  count > 0 ? `${count} ${name}${count === 1 ? "" : "s"}` : undefined;
