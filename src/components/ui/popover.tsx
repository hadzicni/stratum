"use client";

import type { ComponentProps, ReactNode } from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

import { popupClass } from "@/components/ui/menu";
import { cn } from "@/lib/utils";

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;

function PopoverContent({
  className,
  label,
  anchor,
  container,
  initialFocus,
  finalFocus,
  children,
}: Pick<ComponentProps<typeof PopoverPrimitive.Positioner>, "anchor"> &
  Pick<ComponentProps<typeof PopoverPrimitive.Portal>, "container"> &
  Pick<
    ComponentProps<typeof PopoverPrimitive.Popup>,
    "initialFocus" | "finalFocus"
  > & {
    className?: string;
    label: string;
    children: ReactNode;
  }) {
  return (
    <PopoverPrimitive.Portal container={container}>
      <PopoverPrimitive.Positioner
        className="z-50"
        align="start"
        sideOffset={6}
        collisionPadding={8}
        anchor={anchor}
      >
        <PopoverPrimitive.Popup
          aria-label={label}
          initialFocus={initialFocus}
          finalFocus={finalFocus}
          className={cn(popupClass, "p-3", className)}
        >
          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverContent, PopoverTrigger };
