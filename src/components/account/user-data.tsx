"use client";

import { Count } from "@/components/shared/count";
import { Drawing } from "@/components/shared/drawing";
import { ViewSection } from "@/components/shared/view-section";
import { Button, buttonVariants } from "@/components/ui/button";
import { EXPORT_HREF } from "@/lib/files/download";
import { formatSize, MAX_ACCOUNT_BYTES } from "@/lib/files/files";
import { getDropped } from "@/lib/files/read-files";
import { useFileDrop } from "@/hooks/use-file-drop";
import { useImport } from "@/hooks/use-import";
import { cn } from "@/lib/utils";

/** Everything the user has written, to take along, and a place for more of it. */
export function UserData({
  pages,
  tasks,
  usedBytes,
}: {
  pages: number;
  tasks: number;
  /** What the images and files in pages take. */
  usedBytes: number;
}) {
  const { importFiles, chooseFiles, importing, progress } = useImport();
  const holdsFiles = useFileDrop({
    onDrop: ({ dataTransfer }) => importFiles(getDropped(dataTransfer!)),
  });

  return (
    <ViewSection
      title="Your data"
      description="In files that other apps can read and write."
    >
      <div
        data-files={importing ? "inside" : holdsFiles ? "above" : undefined}
        className="group/drawing flex items-center gap-x-7 gap-y-4 max-sm:flex-col max-sm:items-start"
      >
        <Drawing name="archive" className="-ml-3.5 w-34 shrink-0" />
        <div>
          <p className="grid max-w-sm text-pretty text-muted-foreground *:col-start-1 *:row-start-1 *:transition-opacity *:duration-calm">
            <span className="group-data-[files=above]/drawing:opacity-0">
              <Count value={pages} /> {pages === 1 ? "page" : "pages"} and{" "}
              <Count value={tasks} /> {tasks === 1 ? "task" : "tasks"}.{" "}
              {usedBytes > 0 &&
                `Images and files take ${formatSize(usedBytes)} of ${formatSize(MAX_ACCOUNT_BYTES)}. `}
              Files and folders with Markdown{" "}
              <span className="pointer-coarse:hidden">that you drop here</span>{" "}
              become pages.
            </span>
            <span
              aria-hidden="true"
              className="self-center text-foreground opacity-0 group-data-[files=above]/drawing:opacity-100"
            >
              Drop them to make pages.
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={EXPORT_HREF}
              download
              // Merges the border of all buttons with the one of this kind.
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Download everything
            </a>
            <Button
              variant="outline"
              onClick={chooseFiles}
              disabled={importing}
            >
              {progress ? `Files: ${progress}` : "Import"}
            </Button>
          </div>
        </div>
      </div>
    </ViewSection>
  );
}
