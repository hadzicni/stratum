import type { Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  BetweenHorizontalStartIcon,
  BetweenHorizontalEndIcon,
  BetweenVerticalEndIcon,
  BetweenVerticalStartIcon,
  PanelTopIcon,
  Trash2Icon,
} from "lucide-react";

import { MenuItem, MenuSeparator } from "@/components/ui/menu";
import {
  deleteFromTable,
  getTableSize,
  hasHeader,
  insertInTable,
  moveInTable,
  toggleTableHeader,
  type Axis,
  type TableChange,
  type TablePlace,
} from "@/lib/editor/table";

/** What can be done with a row, a column, or both of a cell. */
export function TableMenuItems({
  editor,
  spot,
  table,
  menu,
  onChange,
}: {
  editor: Editor;
  spot: TablePlace;
  table: Node;
  menu?: Axis | "cell";
  onChange: (change: TableChange | null) => void;
}) {
  const size = getTableSize(table);
  const insert = (axis: Axis, index: number) =>
    onChange(insertInTable(editor.state, spot, axis, index));
  const move = (axis: Axis, step: 1 | -1) =>
    onChange(moveInTable(editor.state, spot, axis, spot[axis] + step));
  const remove = (axis: Axis) =>
    onChange(deleteFromTable(editor.state, spot, axis));

  return (
    <>
      {menu !== "column" && (
        <>
          <MenuItem onClick={() => insert("row", spot.row)}>
            <BetweenHorizontalEndIcon />
            Add row above
          </MenuItem>
          <MenuItem onClick={() => insert("row", spot.row + 1)}>
            <BetweenHorizontalStartIcon />
            Add row below
          </MenuItem>
          <MenuItem disabled={spot.row === 0} onClick={() => move("row", -1)}>
            <ArrowUpIcon />
            Move row up
          </MenuItem>
          <MenuItem
            disabled={spot.row === size.row - 1}
            onClick={() => move("row", 1)}
          >
            <ArrowDownIcon />
            Move row down
          </MenuItem>
          {(menu === "cell" || spot.row === 0) && (
            <MenuItem
              onClick={() => onChange(toggleTableHeader(editor.state, spot))}
            >
              <PanelTopIcon />
              {hasHeader(table) ? "Remove header" : "Use as header"}
            </MenuItem>
          )}
          <MenuItem onClick={() => remove("row")}>
            <Trash2Icon />
            Delete row
          </MenuItem>
        </>
      )}
      {menu === "cell" && <MenuSeparator />}
      {menu !== "row" && (
        <>
          <MenuItem onClick={() => insert("column", spot.column)}>
            <BetweenVerticalEndIcon />
            Add column before
          </MenuItem>
          <MenuItem onClick={() => insert("column", spot.column + 1)}>
            <BetweenVerticalStartIcon />
            Add column after
          </MenuItem>
          <MenuItem
            disabled={spot.column === 0}
            onClick={() => move("column", -1)}
          >
            <ArrowLeftIcon />
            Move column left
          </MenuItem>
          <MenuItem
            disabled={spot.column === size.column - 1}
            onClick={() => move("column", 1)}
          >
            <ArrowRightIcon />
            Move column right
          </MenuItem>
          <MenuItem onClick={() => remove("column")}>
            <Trash2Icon />
            Delete column
          </MenuItem>
        </>
      )}
    </>
  );
}
