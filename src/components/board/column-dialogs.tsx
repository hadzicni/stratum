"use client";

import { useRef, type RefObject } from "react";

import {
  addStatusAction,
  deleteStatusAction,
  renameColumnAction,
} from "@/actions/columns";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { NameDialog } from "@/components/shared/name-dialog";
import {
  getNeighbor,
  getPlaceAfter,
  type Column,
  type ColumnId,
} from "@/lib/tasks/board";
import { MAX_STATUS_TITLE_LENGTH } from "@/lib/tasks/task-input";

export type ColumnDialog = {
  kind: "new" | "rename" | "delete";
  /** The one it is about, or which the new one goes next to. */
  column: Column;
  open: boolean;
};

/** Creates, renames and deletes the statuses of the board. */
export function ColumnDialogs({
  dialog,
  onDialog,
  columns,
  board,
  onAdded,
}: {
  /** The one that is open, or was open last and keeps its text while it leaves. */
  dialog: ColumnDialog;
  onDialog: (dialog: ColumnDialog) => void;
  columns: Column[];
  board: RefObject<HTMLElement | null>;
  onAdded: (id: ColumnId) => void;
}) {
  const { kind, column } = dialog;
  // The column whose menu gets the focus, if it is not the one that opened the dialog.
  const next = useRef<ColumnId>(undefined);

  function finalFocus() {
    const id = next.current;
    next.current = undefined;
    const menus = board.current!.querySelectorAll<HTMLElement>(
      // Small screens have one menu for the column that is shown.
      `:is([data-column="${id}"], [data-column-picker]) [data-column-menu]`,
    );
    const menu = [...menus].find((menu) => menu.checkVisibility());
    return (id && menu) || true;
  }

  const fieldProps = {
    placeholder: "Such as Waiting or Review",
    maxLength: MAX_STATUS_TITLE_LENGTH,
  };

  const getProps = (of: ColumnDialog["kind"]) => ({
    open: dialog.open && kind === of,
    onOpenChange: (open: boolean) => onDialog({ ...dialog, open }),
  });

  return (
    <>
      <NameDialog
        {...getProps("new")}
        {...fieldProps}
        title="New status"
        finalFocus={finalFocus}
        save={async (name) => {
          const { id, error } = await addStatusAction(
            name,
            getPlaceAfter(columns, column.id),
          );
          if (id) {
            next.current = id;
            onAdded(id);
          }
          return { error };
        }}
      />
      <NameDialog
        {...getProps("rename")}
        {...fieldProps}
        title="Rename status"
        finalFocus={finalFocus}
        name={column.title}
        save={(name) => renameColumnAction(column.id, name)}
      />
      <ConfirmDialog
        {...getProps("delete")}
        finalFocus={finalFocus}
        title={`Delete the status "${column.title}"?`}
        description={`Its tasks go back to "${columns[0].title}", also those of other lists.`}
        confirmLabel="Delete status"
        onConfirm={async () => {
          next.current = getNeighbor(
            columns.map(({ id }) => id),
            column.id,
          );
          await deleteStatusAction(column.id);
        }}
      />
    </>
  );
}
