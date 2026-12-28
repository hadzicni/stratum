"use client";

import { useRef, useState } from "react";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CalendarArrowUpIcon,
  CalendarIcon,
  CalendarOffIcon,
  CircleCheckBigIcon,
  CopyIcon,
  EllipsisIcon,
  PencilIcon,
  SquareKanbanIcon,
  Trash2Icon,
} from "lucide-react";

import { DatePopoverContent } from "@/components/shared/date-picker";
import { DayTag } from "@/components/shared/day-tag";
import { PriorityMark } from "@/components/tasks/priority-mark";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Submenu,
} from "@/components/ui/menu";
import { Popover } from "@/components/ui/popover";
import type { Task } from "@/db/schema";
import type { useContextMenu } from "@/hooks/use-context-menu";
import { formatDueDate } from "@/lib/dates/due-date";
import { addDays } from "@/lib/dates/week";
import type { Column, ColumnId } from "@/lib/tasks/board";
import { PRIORITIES, type Priority } from "@/lib/tasks/priority";

/** With more of them, the statuses have a menu of their own. */
const MAX_COLUMN_ITEMS = 3;

/** What a card on the board can do in addition. */
export type BoardActions = {
  onColumn: (column: ColumnId) => void;
  onPriority: (priority: Priority) => void;
  /** Missing at the ends of the column. */
  onUp?: () => void;
  onDown?: () => void;
  /** Whether it is one of the selected cards. Missing while none is. */
  selected?: boolean;
  /** Selects the card or takes it out, or selects all cards up to it. */
  onSelect: (range?: boolean) => void;
};

/** The priorities to give something. */
export const PriorityMenuItems = ({
  current,
  onPriority,
}: {
  /** The one it has already. */
  current?: Priority;
  onPriority: (priority: Priority) => void;
}) =>
  PRIORITIES.filter(({ priority }) => priority !== current).map(
    ({ priority, label }) => (
      <MenuItem key={priority} onClick={() => onPriority(priority)}>
        <PriorityMark priority={priority} />
        {label}
      </MenuItem>
    ),
  );

/** The dates to move something to. */
export function DateMenuItems({
  today,
  dueDate,
  keepsDate,
  onMove,
  onPick,
}: {
  today: string;
  /** Where it is already. */
  dueDate?: string | null;
  /** Leaves out "No date". */
  keepsDate?: boolean;
  onMove: (date: string | null) => void;
  onPick: () => void;
}) {
  const dates = [
    { label: "Today", date: today },
    { label: "Tomorrow", date: addDays(today, 1) },
    { label: "Next week", date: addDays(today, 7) },
  ].filter(({ date }) => date !== dueDate);
  return (
    <>
      {dates.map(({ label, date }) => (
        <MenuItem key={label} onClick={() => onMove(date)}>
          <CalendarArrowUpIcon />
          {label}
          <DayTag date={date} className="ml-auto text-sm">
            {formatDueDate(date, today)}
          </DayTag>
        </MenuItem>
      ))}
      <MenuItem onClick={onPick}>
        <CalendarIcon />
        Pick a day…
      </MenuItem>
      {!keepsDate && (
        <MenuItem onClick={() => onMove(null)}>
          <CalendarOffIcon />
          No date
        </MenuItem>
      )}
    </>
  );
}

/** Moves a task to another column or date, gives it a priority, or deletes it. */
export function TaskMenu({
  task: { title, dueDate, repeat, priority, completedAt },
  today,
  className,
  disabled,
  columns,
  column,
  onColumn,
  board,
  contextMenu: { menu, anchor },
  onEdit,
  onDuplicate,
  onMove,
  onPriority,
  onDelete,
}: {
  task: Task;
  today: string;
  className?: string;
  disabled?: boolean;
  columns: Column[];
  column: ColumnId;
  onColumn: (column: ColumnId) => void;
  board?: BoardActions;
  /** Opens it on the task as well. */
  contextMenu: ReturnType<typeof useContextMenu>;
  onEdit: () => void;
  onDuplicate: () => void;
  onMove: (date: string | null) => void;
  onPriority: (priority: Priority) => void;
  onDelete: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [picking, setPicking] = useState(false);
  const dateItems = (
    <DateMenuItems
      today={today}
      dueDate={dueDate}
      keepsDate={!dueDate || repeat !== null}
      onMove={onMove}
      onPick={() => setPicking(true)}
    />
  );

  const columnItems = columns
    .filter(({ id }) => id !== column)
    .map(({ id, title }) => (
      <MenuItem key={id} onClick={() => onColumn(id)}>
        <ArrowRightIcon />
        Move to &ldquo;{title}&rdquo;
      </MenuItem>
    ));

  return (
    <>
      <Menu {...menu}>
        <MenuTrigger
          render={
            <Button
              ref={trigger}
              variant="ghost"
              size="icon-xs"
              className={className}
              aria-label={`Actions for "${title}"`}
              disabled={disabled}
            >
              <EllipsisIcon />
            </Button>
          }
        />
        <MenuContent
          anchor={anchor}
          align={anchor ? "start" : "end"}
          className="min-w-56"
        >
          <MenuItem onClick={onEdit}>
            <PencilIcon />
            Edit
          </MenuItem>
          <MenuItem onClick={onDuplicate}>
            <CopyIcon />
            Duplicate
          </MenuItem>
          {board && (
            <MenuItem onClick={() => board.onSelect()}>
              <CircleCheckBigIcon />
              Select
            </MenuItem>
          )}
          {columnItems.length <= MAX_COLUMN_ITEMS ? (
            columnItems
          ) : (
            <Submenu
              label={
                <>
                  <SquareKanbanIcon />
                  Status
                </>
              }
            >
              {columnItems}
            </Submenu>
          )}
          <Submenu
            label={
              <>
                <PriorityMark priority={priority} />
                Priority
              </>
            }
          >
            <PriorityMenuItems current={priority} onPriority={onPriority} />
          </Submenu>
          {board && !completedAt && (
            <>
              <MenuItem disabled={!board.onUp} onClick={board.onUp}>
                <ArrowUpIcon />
                Move up
              </MenuItem>
              <MenuItem disabled={!board.onDown} onClick={board.onDown}>
                <ArrowDownIcon />
                Move down
              </MenuItem>
            </>
          )}
          {!completedAt &&
            (board ? (
              <Submenu
                label={
                  <>
                    <CalendarIcon />
                    Due date
                  </>
                }
              >
                {dateItems}
              </Submenu>
            ) : (
              <>
                <MenuSeparator />
                {dateItems}
              </>
            ))}
          <MenuSeparator />
          <MenuItem onClick={onDelete}>
            <Trash2Icon />
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
      <Popover open={picking} onOpenChange={setPicking}>
        <DatePopoverContent
          label={`Move "${title}"`}
          value={dueDate}
          today={today}
          anchor={trigger}
          finalFocus={trigger}
          onChange={(date) => {
            setPicking(false);
            if (date !== dueDate) {
              onMove(date);
            }
          }}
        />
      </Popover>
    </>
  );
}
