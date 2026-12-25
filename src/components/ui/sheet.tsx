"use client";

import type { ComponentProps, ReactNode } from "react";
import { Drawer as SheetPrimitive } from "@base-ui/react/drawer";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Slides in from the left edge and leaves with a swipe back to it, see `.sheet`. */
function Sheet(props: ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root swipeDirection="left" {...props} />;
}

function SheetContent({
  title,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof SheetPrimitive.Popup>, "title"> & {
  /** For screen readers. */
  title: string;
  children: ReactNode;
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Backdrop
        data-shade=""
        className="fixed inset-0 z-40 bg-shade opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-calm data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0"
      />
      <SheetPrimitive.Viewport className="fixed inset-0 z-40">
        <SheetPrimitive.Popup
          className={cn(
            "sheet absolute inset-y-0 left-0 w-72 max-w-[85vw] outline-none",
            className,
          )}
          {...props}
        >
          <SheetPrimitive.Content className="flex h-full flex-col">
            <SheetPrimitive.Title className="sr-only">
              {title}
            </SheetPrimitive.Title>
            {children}
            {/* The last one, so that it lies on the rest. */}
            <SheetPrimitive.Close
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Close ${title.toLowerCase()}`}
                  className="absolute top-2 right-2"
                />
              }
            >
              <XIcon />
            </SheetPrimitive.Close>
          </SheetPrimitive.Content>
        </SheetPrimitive.Popup>
      </SheetPrimitive.Viewport>
    </SheetPrimitive.Portal>
  );
}

export { Sheet, SheetContent };
