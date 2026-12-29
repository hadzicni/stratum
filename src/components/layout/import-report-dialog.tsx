"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
} from "@/components/ui/dialog";
import { groupLost, type Lost } from "@/lib/markdown/lost";

/** How many names are listed of each kind. */
const MAX_NAMES = 5;

/** What an import has lost, by its kind. */
export function ImportReportDialog({
  lost,
  open,
  onOpenChange,
}: {
  lost: Lost[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Not everything was imported"
        description="This is missing. Your files still have it."
      >
        <ul
          // Can be scrolled by keyboard.
          tabIndex={0}
          aria-label="What is missing"
          className="-mx-1 max-h-[50dvh] space-y-4 overflow-y-auto overscroll-contain px-1 outline-none"
        >
          {groupLost(lost).map(({ title, count, names }) => (
            <li key={title}>
              <p className="flex justify-between gap-4 font-medium">
                {title}
                <span className="font-normal text-muted-foreground tabular-nums">
                  {count}
                </span>
              </p>
              <ul className="text-sm text-muted-foreground">
                {names.slice(0, MAX_NAMES).map((name, index) => (
                  <li key={index} className="line-clamp-2 break-words">
                    {name}
                  </li>
                ))}
                {names.length > MAX_NAMES && (
                  <li>and {names.length - MAX_NAMES} more</li>
                )}
              </ul>
            </li>
          ))}
        </ul>
        <DialogActions>
          <DialogClose render={<Button />}>Done</DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
