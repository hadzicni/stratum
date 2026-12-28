"use client";

import { useState } from "react";
import { HourglassIcon, ListFilterIcon, TargetIcon, XIcon } from "lucide-react";

import { Count } from "@/components/shared/count";
import { PriorityMark } from "@/components/tasks/priority-mark";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import { useShortcut } from "@/hooks/use-shortcut";
import {
  isFiltering,
  NO_FILTER,
  NONE,
  toggle,
  type BoardFilter,
  type Due,
} from "@/lib/tasks/board-filter";
import { getPriorityLabel, PRIORITIES } from "@/lib/tasks/priority";
import { cn } from "@/lib/utils";

const DUE_LABELS: Record<Due, string> = {
  today: "Due today",
  overdue: "Overdue",
  week: "Due this week",
  none: "No date",
};
const DUES: Due[] = ["today", "overdue", "week", "none"];
const WAITING = "Waiting for another task";

const withNone = (items: { id: string; name: string }[], none: string) =>
  items.length > 0 ? [...items, { id: NONE, name: none }] : [];

/** Chooses what the board shows, and says so while something is left out. */
export function FilterButton({
  filter,
  onChange,
  lists,
  projects = [],
  onlyLists = false,
}: {
  filter: BoardFilter;
  onChange: (filter: BoardFilter) => void;
  /** Empty on the board of a list. */
  lists: List[];
  /** The same for a project. */
  projects?: ProjectSummary[];
  /** Where neither the date nor the priority matters. */
  onlyLists?: boolean;
}) {
  const [open, setOpen] = useState(false);
  useShortcut("f", () => setOpen(true));

  const listItems = withNone(lists, "No list");
  const projectItems = withNone(
    // What is completed is only there while it is chosen.
    projects.filter(
      ({ id, completedAt }) => !completedAt || filter.projects.includes(id),
    ),
    "No project",
  );
  const active = isFiltering(filter);
  const clear = () => onChange(NO_FILTER);
  const names = [
    ...filter.due.map((due) => DUE_LABELS[due]),
    ...filter.is.map(() => WAITING),
    ...filter.priorities.map(getPriorityLabel),
    ...listItems
      .filter(({ id }) => filter.lists.includes(id))
      .map(({ name }) => name),
    ...projectItems
      .filter(({ id }) => filter.projects.includes(id))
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
                <span className="max-md:hidden @max-2xl/head:hidden">
                  Filter
                </span>
              )}
            </Button>
          }
        />
        <MenuContent align="end">
          {!onlyLists && (
            <>
              {DUES.map((due) => (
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
              <MenuCheckboxItem
                checked={filter.is.includes("waiting")}
                onCheckedChange={() =>
                  onChange({ ...filter, is: toggle(filter.is, "waiting") })
                }
              >
                {WAITING}
                <HourglassIcon className="ml-auto" />
              </MenuCheckboxItem>
              <MenuSeparator />
              {PRIORITIES.map(({ priority, label }) => (
                <MenuCheckboxItem
                  key={priority}
                  checked={filter.priorities.includes(priority)}
                  onCheckedChange={() =>
                    onChange({
                      ...filter,
                      priorities: toggle(filter.priorities, priority),
                    })
                  }
                >
                  {label}
                  <PriorityMark priority={priority} className="ml-auto" />
                </MenuCheckboxItem>
              ))}
              {listItems.length > 0 && <MenuSeparator />}
            </>
          )}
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
          {projectItems.length > 0 && <MenuSeparator />}
          {projectItems.map(({ id, name }) => (
            <MenuCheckboxItem
              key={id}
              checked={filter.projects.includes(id)}
              onCheckedChange={() =>
                onChange({ ...filter, projects: toggle(filter.projects, id) })
              }
            >
              <span className="max-w-56 truncate">{name}</span>
              <TargetIcon className="ml-auto" />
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
