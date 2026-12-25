"use client";

import type { ReactNode } from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon } from "lucide-react";

import {
  DetailLabel,
  detailRowClass,
  DetailValue,
} from "@/components/ui/detail-row";
import { itemClass, popupClass } from "@/components/ui/menu";
import { cn } from "@/lib/utils";

const Select = SelectPrimitive.Root;

/** Shows the choice after an icon that says what it is about. */
function SelectTrigger({
  icon,
  className,
  ...props
}: Omit<SelectPrimitive.Trigger.Props, "children"> & { icon: ReactNode }) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "flex h-8 w-fit min-w-0 items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-sm transition-colors select-none hover:border-[color-mix(in_oklab,var(--input),var(--foreground)_25%)] disabled:cursor-not-allowed disabled:opacity-50 data-popup-open:border-ring [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
        className,
      )}
      {...props}
    >
      {icon}
      <SelectPrimitive.Value className="truncate" />
    </SelectPrimitive.Trigger>
  );
}

/** The same as a row of the details, with what it is about on the left. */
function SelectRow({
  icon,
  label,
  isSet,
  ...props
}: Omit<SelectPrimitive.Trigger.Props, "children" | "className"> & {
  icon: ReactNode;
  label: string;
  isSet: boolean;
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      aria-label={label}
      className={detailRowClass}
      {...props}
    >
      <DetailLabel icon={icon}>{label}</DetailLabel>
      <DetailValue isSet={isSet}>
        <SelectPrimitive.Value />
      </DetailValue>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  finalFocus,
}: Pick<SelectPrimitive.Popup.Props, "className" | "children" | "finalFocus">) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        className="z-50 outline-none"
        align="start"
        sideOffset={4}
        collisionPadding={8}
        alignItemWithTrigger={false}
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          finalFocus={finalFocus}
          className={cn(
            popupClass,
            "max-h-(--available-height) max-w-(--available-width) min-w-(--anchor-width) overflow-y-auto overscroll-contain p-1",
            className,
          )}
        >
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(itemClass, className)}
      {...props}
    >
      <SelectPrimitive.ItemText className="min-w-0 truncate">
        {children}
      </SelectPrimitive.ItemText>
      {/* Keeps its room, so that the popup does not change its width. */}
      <span className="ml-auto grid size-4 shrink-0 place-items-center">
        <SelectPrimitive.ItemIndicator>
          <CheckIcon />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectContent, SelectItem, SelectRow, SelectTrigger };
