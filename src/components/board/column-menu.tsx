"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  EllipsisIcon,
  FoldHorizontalIcon,
  GaugeIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuSeparator,
  MenuTrigger,
  Submenu,
} from "@/components/ui/menu";
import { cn } from "@/lib/utils";

const LIMITS = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20];

/** What one can do with a column of the board. */
export function ColumnMenu({
  title,
  className,
  onRename,
  onAdd,
  onFold,
  limit,
  onLimit,
  move,
  onDelete,
}: {
  title: string;
  className?: string;
  onRename: () => void;
  /** Missing if there is no room for another one. */
  onAdd?: () => void;
  /** Missing where only one column is shown. */
  onFold?: () => void;
  limit?: number | null;
  /** Missing for the last column. */
  onLimit?: (limit: number | null) => void;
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
        {onFold && (
          <MenuItem onClick={onFold}>
            <FoldHorizontalIcon />
            Fold
          </MenuItem>
        )}
        {onLimit && (
          <Submenu
            label={
              <>
                <GaugeIcon />
                Limit
              </>
            }
          >
            <MenuRadioGroup
              label="How many tasks at once"
              value={limit ?? 0}
              options={[...new Set([0, ...LIMITS, limit ?? 0])]
                .sort((a, b) => a - b)
                .map((value) => ({
                  value,
                  label: value === 0 ? "No limit" : value,
                }))}
              onChange={(value) => onLimit(value || null)}
            />
          </Submenu>
        )}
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
