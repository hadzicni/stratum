"use client";

import { usePathname } from "next/navigation";

import { Keys } from "@/components/commands/keys";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getShortcutGroups } from "@/lib/shortcuts";

/** All shortcuts, those of the current view first. */
export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Keyboard shortcuts" className="sm:max-w-3xl">
        <div
          // Can be scrolled by keyboard.
          tabIndex={0}
          role="group"
          aria-label="Shortcuts by view"
          className="-mx-5 -mb-5 min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 outline-none sm:columns-2 sm:gap-10"
        >
          {getShortcutGroups(pathname).map(({ title, shortcuts }) => (
            <section key={title} className="mb-6 break-inside-avoid">
              <h3 className="mb-1.5 text-sm font-medium text-muted-foreground">
                {title}
              </h3>
              <dl>
                {shortcuts.map(({ does, keys }) => (
                  <div
                    key={does}
                    className="flex min-h-8 items-center gap-4 py-1"
                  >
                    <dt className="min-w-0 flex-1">{does}</dt>
                    <dd className="flex max-w-3/5 shrink-0 flex-wrap justify-end gap-x-3 gap-y-1.5">
                      {keys.map((combination) => (
                        <Keys key={combination}>{combination}</Keys>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
