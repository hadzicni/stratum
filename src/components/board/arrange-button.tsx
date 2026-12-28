"use client";

import { ArrowDownWideNarrowIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import {
  ARRANGE_BY,
  isArranged,
  type ArrangeBy,
  type Arrangement,
} from "@/lib/tasks/arrangement";
import { cn } from "@/lib/utils";

const LABELS: Record<Exclude<ArrangeBy, "none">, string> = {
  date: "Due date",
  priority: "Priority",
  list: "List",
  project: "Project",
};

/** Sorts and groups the cards of all columns, and says so while it does. */
export function ArrangeButton({
  arrangement,
  onChange,
  same,
}: {
  arrangement: Arrangement;
  onChange: (arrangement: Arrangement) => void;
  /** What all tasks have in common, so that it would change nothing. */
  same: ArrangeBy[];
}) {
  const { sort, group } = arrangement;
  const active = isArranged(arrangement);
  const names = [
    sort !== "none" && `by ${LABELS[sort].toLowerCase()}`,
    group !== "none" && `in groups by ${LABELS[group].toLowerCase()}`,
  ].filter(Boolean);
  const getOptions = (none: string) =>
    ARRANGE_BY.filter((by) => !same.includes(by)).map((by) => ({
      value: by,
      label: by === "none" ? none : LABELS[by],
    }));

  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "hover:bg-foreground/6 aria-expanded:bg-foreground/6 max-md:size-9 max-md:px-0 pointer-coarse:h-9 max-md:[&_svg]:size-4.5",
              active && "bg-foreground/8 text-foreground",
            )}
            aria-label={active ? `Sort: ${names.join(", ")}` : "Sort"}
          >
            <ArrowDownWideNarrowIcon />
            <span className="max-md:hidden @max-2xl/head:hidden">Sort</span>
          </Button>
        }
      />
      <MenuContent align="end">
        <MenuRadioGroup
          label="Sort by"
          value={sort}
          options={getOptions("Your own order")}
          onChange={(sort) => onChange({ sort, group })}
        />
        <MenuSeparator />
        <MenuRadioGroup
          label="Group by"
          value={group}
          options={getOptions("Nothing")}
          onChange={(group) => onChange({ sort, group })}
        />
      </MenuContent>
    </Menu>
  );
}
