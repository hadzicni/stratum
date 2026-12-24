"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { Count } from "@/components/count";
import { Drawing } from "@/components/drawing";
import { SettingsSection } from "@/components/settings-section";
import { Button, buttonVariants } from "@/components/ui/button";
import { EXPORT_HREF } from "@/lib/download";
import { getDropped } from "@/lib/read-files";
import { useImport } from "@/lib/use-import";
import { cn } from "@/lib/utils";

/** Everything the user has written, to take along, and a place for more of it. */
export function DataSettings({
  pages,
  tasks,
}: {
  pages: number;
  tasks: number;
}) {
  const { importFiles, chooseFiles, importing } = useImport();
  const holdsFiles = useFileDrop(importFiles);

  return (
    <SettingsSection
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
              <Count value={tasks} /> {tasks === 1 ? "task" : "tasks"}. Files
              and folders with Markdown{" "}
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
              Import
            </Button>
          </div>
        </div>
      </div>
    </SettingsSection>
  );
}

const hasFiles = ({ dataTransfer }: DragEvent) =>
  dataTransfer?.types.includes("Files") ?? false;

/**
 * Takes files that are dropped anywhere in the window, since the browser would open
 * those that miss their place. Returns whether some are held above it.
 */
function useFileDrop(onDrop: (getFiles: () => Promise<File[]>) => void) {
  const [held, setHeld] = useState(false);
  const handleDrop = useEffectEvent(onDrop);

  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener(
      "dragover",
      (event) => {
        if (hasFiles(event)) {
          event.preventDefault();
          event.dataTransfer!.dropEffect = "copy";
          setHeld(true);
        }
      },
      { signal },
    );
    window.addEventListener(
      "dragleave",
      // Only leaving the window has nothing that comes next.
      (event) => {
        if (!event.relatedTarget) {
          setHeld(false);
        }
      },
      { signal },
    );
    window.addEventListener(
      "drop",
      (event) => {
        if (hasFiles(event)) {
          event.preventDefault();
          setHeld(false);
          handleDrop(getDropped(event.dataTransfer!));
        }
      },
      { signal },
    );
    return () => {
      listeners.abort();
      setHeld(false);
    };
  }, []);

  return held;
}
