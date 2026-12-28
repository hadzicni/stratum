"use client";

import type { ComponentProps, ReactNode } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { CheckIcon, ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export const popupClass =
  "origin-(--transform-origin) rounded-lg border bg-popover text-popover-foreground shadow-raised outline-none pop";

const Menu = MenuPrimitive.Root;
const MenuTrigger = MenuPrimitive.Trigger;

function MenuContent({
  className,
  align = "start",
  side = "bottom",
  anchor,
  finalFocus,
  children,
  "aria-describedby": describedBy,
}: Pick<
  ComponentProps<typeof MenuPrimitive.Popup>,
  "finalFocus" | "aria-describedby"
> &
  Pick<ComponentProps<typeof MenuPrimitive.Positioner>, "anchor"> & {
    className?: string;
    align?: "start" | "center" | "end";
    side?: "top" | "bottom" | "left" | "right";
    children: ReactNode;
  }) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="z-50 outline-none"
        align={align}
        side={side}
        sideOffset={4}
        collisionPadding={8}
        anchor={anchor}
      >
        <MenuPrimitive.Popup
          finalFocus={finalFocus}
          aria-describedby={describedBy}
          className={cn(
            popupClass,
            "max-h-(--available-height) min-w-48 overflow-y-auto p-1",
            className,
          )}
        >
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

export const itemClass =
  "flex h-8 items-center gap-2.5 rounded-sm px-2 text-base outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:h-10 data-disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

function MenuItem({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.Item>) {
  return <MenuPrimitive.Item className={cn(itemClass, className)} {...props} />;
}

/** Can be on or off. The menu stays open for the next one. */
function MenuCheckboxItem({
  className,
  children,
  ...props
}: ComponentProps<typeof MenuPrimitive.CheckboxItem>) {
  return (
    <MenuPrimitive.CheckboxItem
      closeOnClick={false}
      className={cn(itemClass, "group/item", className)}
      {...props}
    >
      <CheckIcon className="scale-60 text-foreground! opacity-0 transition-[scale,opacity] duration-quick group-data-checked/item:scale-100 group-data-checked/item:opacity-100" />
      {children}
    </MenuPrimitive.CheckboxItem>
  );
}

/** One of several values. The menu stays open, like with a checkbox. */
function MenuRadioGroup<T extends string | number>({
  label,
  labelHidden,
  value,
  options,
  onChange,
}: {
  label: string;
  labelHidden?: boolean;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <MenuPrimitive.RadioGroup value={value} onValueChange={onChange}>
      <MenuPrimitive.GroupLabel
        className={
          labelHidden
            ? "sr-only"
            : "px-2 pt-1.5 pb-1 text-sm font-medium text-muted-foreground"
        }
      >
        {label}
      </MenuPrimitive.GroupLabel>
      {options.map(({ value, label }) => (
        <MenuPrimitive.RadioItem
          key={value}
          value={value}
          className={cn(itemClass, "group/item")}
        >
          <CheckIcon className="scale-60 text-foreground! opacity-0 transition-[scale,opacity] duration-quick group-data-checked/item:scale-100 group-data-checked/item:opacity-100" />
          {label}
        </MenuPrimitive.RadioItem>
      ))}
    </MenuPrimitive.RadioGroup>
  );
}

/** A menu inside a menu. */
function Submenu({
  label,
  finalFocus,
  children,
}: Pick<MenuPrimitive.Popup.Props, "finalFocus"> & {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <MenuPrimitive.SubmenuRoot>
      <MenuPrimitive.SubmenuTrigger
        className={cn(itemClass, "data-popup-open:bg-accent")}
      >
        {label}
        <ChevronRightIcon className="ml-auto" />
      </MenuPrimitive.SubmenuTrigger>
      <MenuContent side="right" finalFocus={finalFocus}>
        {children}
      </MenuContent>
    </MenuPrimitive.SubmenuRoot>
  );
}

function MenuSeparator() {
  return <MenuPrimitive.Separator className="mx-1 my-1 h-px bg-border" />;
}

export {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuSeparator,
  MenuTrigger,
  Submenu,
};
