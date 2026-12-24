"use client";

import { useState } from "react";
import { ListFilterIcon, XIcon } from "lucide-react";

import { Count } from "@/components/count";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import type { List } from "@/db/schema";
import {
  isFiltering,
  NO_LIST,
  toggle,
  type BoardFilter,
  type Due,
} from "@/lib/board-filter";
import { useShortcut } from "@/lib/use-shortcut";
import { cn } from "@/lib/utils";

const DUE_LABELS: Record<Due, string> = {
  today: "Due today",
  overdue: "Overdue",
};

/** Chooses what the board shows, and says so while something is left out. */
export function FilterButton({
  filter,
  onChange,
  lists,
  dues = ["today", "overdue"],
}: {
  filter: BoardFilter;
  onChange: (filter: BoardFilter) => void;
  /** Empty on the board of a list. */
  lists: List[];
  /** What can be chosen about the date. */
  dues?: Due[];
}) {
  const [open, setOpen] = useState(false);
  useShortcut("f", () => setOpen(true));

  const listItems = [
    ...lists.map(({ id, name }) => ({ id, name })),
    ...(lists.length > 0 ? [{ id: NO_LIST, name: "No list" }] : []),
  ];
  const active = isFiltering(filter);
  const clear = () => onChange({ due: [], lists: [] });
  const names = [
    ...filter.due.map((due) => DUE_LABELS[due]),
    ...listItems
      .filter(({ id }) => filter.lists.includes(id))
      .map(({ name }) => name),
  ];

  return (
    <div
      className={cn(
        "flex min-w-0 items-center rounded-md transition-colors",
        active && "bg-foreground/8",
      )}
    >
      <Menu open={open} onOpenChange={setOpen}>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "min-w-0 shrink hover:bg-foreground/6 aria-expanded:bg-foreground/6 pointer-coarse:h-9",
                active
                  ? "text-foreground md:pr-1"
                  : "max-md:size-9 max-md:px-0 max-md:[&_svg]:size-4.5",
              )}
              aria-label={active ? `Filter: ${names.join(", ")}` : "Filter"}
              aria-keyshortcuts="f"
            >
              <ListFilterIcon />
              {active ? (
                <>
                  <span className="truncate max-md:hidden md:max-w-64">
                    {names.join(", ")}
                  </span>
                  <Count value={names.length} className="md:hidden" />
                </>
              ) : (
                <span className="max-md:hidden">Filter</span>
              )}
            </Button>
          }
        />
        <MenuContent align="end">
          {dues.map((due) => (
            <MenuCheckboxItem
              key={due}
              checked={filter.due.includes(due)}
              onCheckedChange={() =>
                onChange({ ...filter, due: toggle(filter.due, due) })
              }
            >
              {DUE_LABELS[due]}
            </MenuCheckboxItem>
          ))}
          {dues.length > 0 && listItems.length > 0 && <MenuSeparator />}
          {listItems.map(({ id, name }) => (
            <MenuCheckboxItem
              key={id}
              checked={filter.lists.includes(id)}
              onCheckedChange={() =>
                onChange({ ...filter, lists: toggle(filter.lists, id) })
              }
            >
              <span className="max-w-56 truncate">{name}</span>
            </MenuCheckboxItem>
          ))}
          {active && (
            <div className="md:hidden">
              <MenuSeparator />
              <MenuItem onClick={clear}>
                <XIcon />
                Show everything
              </MenuItem>
            </div>
          )}
        </MenuContent>
      </Menu>
      {active && (
        <Button
          variant="ghost"
          size="icon-sm"
          // On a phone, the menu has it.
          className="hover:bg-foreground/6 max-md:hidden pointer-coarse:size-9"
          aria-label="Show everything"
          onClick={clear}
        >
          <XIcon />
        </Button>
      )}
    </div>
  );
}
