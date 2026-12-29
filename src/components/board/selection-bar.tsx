"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";
import {
  CalendarIcon,
  LayersPlusIcon,
  SquareKanbanIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import { ListIcon } from "@/components/lists/list-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { Count } from "@/components/shared/count";
import { DatePopoverContent } from "@/components/shared/date-picker";
import { PriorityMark } from "@/components/tasks/priority-mark";
import { DateMenuItems, PriorityMenuItems } from "@/components/tasks/task-menu";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { Popover } from "@/components/ui/popover";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import type { Column } from "@/lib/tasks/board";
import type { TasksChange } from "@/lib/tasks/task-changes";
import { useRootMark } from "@/hooks/use-root-mark";
import { cn } from "@/lib/utils";

const actionClass =
  "max-sm:h-12 max-sm:w-11 max-sm:px-0 max-sm:text-foreground max-sm:[&_svg]:size-5 max-[22rem]:w-9 pointer-coarse:h-11";

/**
 * Changes the selected tasks. It is always there, so that it can be seen coming and
 * going. On a phone, it takes the place of the bar at the bottom.
 */
export function SelectionBar({
  count,
  lists,
  projects,
  columns,
  today,
  onChange,
  onClear,
}: {
  count: number;
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
  onChange: (change: TasksChange) => void;
  onClear: () => void;
}) {
  const open = count > 0;
  const openProjects = projects.filter(({ completedAt }) => !completedAt);
  const dateTrigger = useRef<HTMLButtonElement>(null);
  const [picking, setPicking] = useState(false);
  // While it leaves, it does not count down to 0.
  const [shownCount, setShownCount] = useState(count);
  useRootMark("selecting", open);
  if (open && count !== shownCount) {
    setShownCount(count);
  }

  return (
    <div
      role="toolbar"
      aria-label="Selected tasks"
      inert={!open}
      className={cn(
        "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex h-15 max-w-md items-center gap-0.5 rounded-[1.25rem] bg-popover p-1.5 pl-4 text-popover-foreground shadow-raised ring-1 ring-foreground/8 transition-[translate,opacity,scale] duration-calm ease-settle select-none sm:w-max sm:max-w-none md:bottom-6 md:h-12 md:rounded-xl",
        !open && "pointer-events-none translate-y-5 scale-97 opacity-0",
      )}
    >
      <p className="mr-auto text-sm font-medium whitespace-nowrap sm:mr-3">
        <span aria-live="polite">
          <Count value={shownCount} />
          <span className="max-[24rem]:sr-only"> selected</span>
        </span>
      </p>
      <Action icon={<SquareKanbanIcon />} label="Status">
        {columns.map(({ id, title }) => (
          <MenuItem key={id} onClick={() => onChange({ column: id })}>
            {title}
          </MenuItem>
        ))}
      </Action>
      <Action icon={<CalendarIcon />} label="Date" triggerRef={dateTrigger}>
        <DateMenuItems
          today={today}
          onMove={(dueDate) => onChange({ dueDate })}
          onPick={() => setPicking(true)}
        />
      </Action>
      <Popover open={picking} onOpenChange={setPicking}>
        <DatePopoverContent
          label="Move the selected tasks"
          value={null}
          today={today}
          anchor={dateTrigger}
          finalFocus={dateTrigger}
          onChange={(dueDate) => {
            setPicking(false);
            onChange({ dueDate });
          }}
        />
      </Popover>
      <Action icon={<PriorityMark priority={2} />} label="Priority">
        <PriorityMenuItems onPriority={(priority) => onChange({ priority })} />
      </Action>
      {lists.length + openProjects.length > 0 && (
        <Action icon={<LayersPlusIcon />} label="Add to">
          {lists.map(({ id, name, icon }) => (
            <MenuItem key={id} onClick={() => onChange({ listId: id })}>
              <ListIcon icon={icon} />
              <span className="max-w-56 truncate">{name}</span>
            </MenuItem>
          ))}
          {lists.length > 0 && (
            <MenuItem
              className="text-muted-foreground"
              onClick={() => onChange({ listId: null })}
            >
              <XIcon />
              No list
            </MenuItem>
          )}
          {lists.length > 0 && openProjects.length > 0 && <MenuSeparator />}
          {openProjects.map(({ id, name, icon }) => (
            <MenuItem key={id} onClick={() => onChange({ projectId: id })}>
              <ProjectIcon icon={icon} />
              <span className="max-w-56 truncate">{name}</span>
            </MenuItem>
          ))}
          {openProjects.length > 0 && (
            <MenuItem
              className="text-muted-foreground"
              onClick={() => onChange({ projectId: null })}
            >
              <XIcon />
              No project
            </MenuItem>
          )}
        </Action>
      )}
      <Button
        variant="ghost"
        size="sm"
        className={actionClass}
        aria-label="Delete"
        onClick={() => onChange({ deleted: true })}
      >
        <Trash2Icon />
        <span className="max-sm:hidden">Delete</span>
      </Button>
      <span
        aria-hidden="true"
        className="mx-1 h-5 w-px bg-border max-[24rem]:mx-0"
      />
      <Button
        variant="ghost"
        size="icon-sm"
        className="max-sm:h-12 max-sm:w-11 max-[22rem]:w-9 pointer-coarse:h-11"
        aria-label="Clear the selection"
        aria-keyshortcuts="Escape"
        onClick={onClear}
      >
        <XIcon />
      </Button>
    </div>
  );
}

function Action({
  icon,
  label,
  triggerRef,
  children,
}: {
  icon: ReactNode;
  label: string;
  triggerRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            ref={triggerRef}
            variant="ghost"
            size="sm"
            className={actionClass}
            aria-label={label}
          >
            {icon}
            <span className="max-sm:hidden">{label}</span>
          </Button>
        }
      />
      <MenuContent side="top" align="center">
        {children}
      </MenuContent>
    </Menu>
  );
}
