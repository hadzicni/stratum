"use client";

import { Drawer } from "@base-ui/react/drawer";

import { useRootMark } from "@/hooks/use-root-mark";
import { cn } from "@/lib/utils";

/** Lies on everything behind a dialog, also on the room of the scrollbar. */
export function Shade({ className }: { className?: string }) {
  return (
    <Drawer.Backdrop
      className={cn(
        "fixed inset-0 bg-shade opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-calm data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0",
        className,
      )}
      render={(props, { open }) => (
        <div {...props}>
          <ShadeMark open={open} />
        </div>
      )}
    />
  );
}

function ShadeMark({ open }: { open: boolean }) {
  useRootMark("shaded", open);
  return null;
}
