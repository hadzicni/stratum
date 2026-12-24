"use client";

import { useRef, useState, type RefObject } from "react";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CalendarArrowUpIcon,
  CalendarIcon,
  EllipsisIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";

import { DatePopoverContent } from "@/components/date-picker";
import { DayTag } from "@/components/day-tag";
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
import { COLUMNS, type ColumnId } from "@/lib/board";
import { formatDueDate } from "@/lib/due-date";
import { addDays } from "@/lib/week";

/** What a card on the board can do in addition. */
export type BoardActions = {
  onColumn: (column: ColumnId) => void;
  /** Missing at the ends of the column. */
  onUp?: () => void;
  onDown?: () => void;
};

/** Moves a task to another column or date, or deletes it. */
export function TaskMenu({
  task: { title, dueDate, completedAt },
  today,
  className,
  disabled,
  triggerRef,
  column,
  onColumn,
  board,
  onEdit,
  onMove,
  onDelete,
}: {
  task: Task;
  today: string;
  className?: string;
  disabled?: boolean;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  column: ColumnId;
  onColumn: (column: ColumnId) => void;
  board?: BoardActions;
  /** Missing where a button next to the menu does it. */
  onEdit?: () => void;
  onMove: (date: string) => void;
  onDelete: () => void;
}) {
  const ownRef = useRef<HTMLButtonElement>(null);
  const trigger = triggerRef ?? ownRef;
  const [picking, setPicking] = useState(false);
  const dates = [
    { label: "Today", date: today },
    { label: "Tomorrow", date: addDays(today, 1) },
    { label: "Next week", date: addDays(today, 7) },
  ].filter(({ date }) => date !== dueDate);

  const dateItems = (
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
      <MenuItem onClick={() => setPicking(true)}>
        <CalendarIcon />
        Pick a day…
      </MenuItem>
    </>
  );

  return (
    <>
      <Menu>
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
        <MenuContent align="end" className="min-w-56">
          {onEdit && (
            <MenuItem onClick={onEdit}>
              <PencilIcon />
              Edit
            </MenuItem>
          )}
          {COLUMNS.filter(({ id }) => id !== column).map(({ id, title }) => (
            <MenuItem key={id} onClick={() => onColumn(id)}>
              <ArrowRightIcon />
              Move to &ldquo;{title}&rdquo;
            </MenuItem>
          ))}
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
