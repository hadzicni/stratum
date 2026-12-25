"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  EllipsisIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { cn } from "@/lib/utils";

/** What one can do with a column of the board. */
export function ColumnMenu({
  title,
  className,
  onRename,
  onAdd,
  move,
  onDelete,
}: {
  title: string;
  className?: string;
  onRename: () => void;
  /** Missing if there is no room for another one. */
  onAdd?: () => void;
  /** Missing for the first and the last column, which stay where they are. */
  move?: { onLeft?: () => void; onRight?: () => void };
  onDelete?: () => void;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            data-column-menu=""
            className={cn("text-muted-foreground", className)}
            aria-label={`Actions for the column "${title}"`}
          >
            <EllipsisIcon />
          </Button>
        }
      />
      <MenuContent align="end">
        <MenuItem onClick={onRename}>
          <PencilIcon />
          Rename
        </MenuItem>
        {move && (
          <>
            <MenuItem disabled={!move.onLeft} onClick={move.onLeft}>
              <ArrowLeftIcon />
              Move left
            </MenuItem>
            <MenuItem disabled={!move.onRight} onClick={move.onRight}>
              <ArrowRightIcon />
              Move right
            </MenuItem>
          </>
        )}
        <MenuItem disabled={!onAdd} onClick={onAdd}>
          <PlusIcon />
          New status
        </MenuItem>
        {onDelete && (
          <>
            <MenuSeparator />
            <MenuItem onClick={onDelete}>
              <Trash2Icon />
              Delete
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}
