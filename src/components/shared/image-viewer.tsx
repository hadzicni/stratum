"use client";

import { Drawer as DialogPrimitive } from "@base-ui/react/drawer";
import { ExternalLinkIcon, XIcon } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

/** Shows an image as large as it fits into the window, on a sheet of its own. */
export function ImageViewer({
  open,
  onOpenChange,
  src,
  href,
  name,
  caption,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src: string;
  /** Where it is by itself. */
  href: string;
  /** What can be seen, or the name of the file. */
  name: string;
  caption?: string;
  finalFocus?: DialogPrimitive.Popup.Props["finalFocus"];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          data-shade=""
          className="fixed inset-0 z-50 bg-shade transition-opacity duration-calm data-ending-style:opacity-0 data-starting-style:opacity-0"
        />
        <DialogPrimitive.Viewport className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-8">
          <DialogPrimitive.Popup
            finalFocus={finalFocus}
            className="flex max-w-full min-w-0 pop flex-col rounded-sheet bg-popover p-2 text-popover-foreground shadow-raised outline-none"
          >
            <DialogPrimitive.Title className="sr-only">
              {name}
            </DialogPrimitive.Title>
            {/* It is private, so next/image could not get it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={name}
              decoding="async"
              draggable={false}
              className="mx-auto max-h-[calc(100dvh-7rem)] max-w-full rounded-lg object-contain sm:max-h-[calc(100dvh-9rem)]"
            />
            {/* Never makes the sheet wider than the image. */}
            <div className="flex w-0 min-w-full items-center gap-1 pt-1.5 pl-2">
              <p className="line-clamp-2 min-w-0 flex-1 text-sm wrap-anywhere">
                {caption || name}
              </p>
              <a
                href={href}
                target="_blank"
                rel="noopener"
                aria-label="Open in a new tab"
                title="Open in a new tab"
                className={buttonVariants({ variant: "ghost", size: "icon" })}
              >
                <ExternalLinkIcon />
              </a>
              <DialogPrimitive.Close
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    title="Close"
                  />
                }
              >
                <XIcon />
              </DialogPrimitive.Close>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
