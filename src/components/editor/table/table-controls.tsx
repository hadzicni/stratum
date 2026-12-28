"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { PlusIcon } from "lucide-react";

import { focusEditor, getFrame, toFrame } from "@/components/editor/position";
import { ColumnEdge } from "@/components/editor/table/column-edge";
import { TableGrip, type Spot } from "@/components/editor/table/table-grip";
import { TableMenuItems } from "@/components/editor/table/table-menu";
import {
  applyTableChange,
  getCells,
  getTableElement,
} from "@/components/editor/table/table-motion";
import { Menu, MenuContent } from "@/components/ui/menu";
import {
  getTablePlace,
  getTableSize,
  insertInTable,
  moveInTable,
  type Axis,
  type TableChange,
  type TablePlace,
} from "@/lib/editor/table";
import { cn, isTouch } from "@/lib/utils";

/** How far around a table its handles can be reached. */
const REACH_PX = 28;

const addClass =
  "pointer-events-auto absolute grid place-items-center rounded-md text-muted-foreground opacity-60 transition-[color,background-color,opacity] duration-quick hover:bg-muted hover:text-foreground hover:opacity-100 active:bg-accent";

/**
 * Handles for the row and the column of the cell under the pointer, or of the one
 * with the cursor on touch screens. Dragging one moves it, and a click opens a menu.
 */
export function TableControls({ editor }: { editor: Editor }) {
  const [spot, setSpot] = useState<Spot>();
  const [menu, setMenu] = useState<Axis | "cell">();
  const [dragging, setDragging] = useState<Axis>();
  const [resizing, setResizing] = useState(false);
  const rowGrip = useRef<HTMLButtonElement>(null);
  const columnGrip = useRef<HTMLButtonElement>(null);

  function showAt(place: TablePlace | null | undefined) {
    const { view } = editor;
    const table = place && getTableElement(view, place.pos);
    const cell = place && getCells(view, place.pos)[place.row]?.[place.column];
    setSpot(
      table && cell
        ? {
            pos: place.pos,
            row: place.row,
            column: place.column,
            cell: toFrame(editor, cell.getBoundingClientRect()),
            table: toFrame(editor, table.getBoundingClientRect()),
          }
        : undefined,
    );
  }

  const getPlaceAtCursor = () =>
    getTablePlace(editor.state.selection.$from) ?? undefined;

  const isBusy = () => menu !== undefined || dragging !== undefined || resizing;

  const handlePointerMove = useEffectEvent((event: globalThis.PointerEvent) => {
    if (event.pointerType === "touch" || isBusy()) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const cell = target?.closest("[data-table] :is(td, th)");
    if (cell && editor.view.dom.contains(cell)) {
      const { doc } = editor.state;
      showAt(getTablePlace(doc.resolve(editor.view.posAtDOM(cell, 0))));
      return;
    }
    if (spot) {
      const { left, top } = getFrame(editor).getBoundingClientRect();
      const x = event.clientX - left;
      const y = event.clientY - top;
      const { table } = spot;
      const isNear =
        x > table.left - REACH_PX &&
        x < table.right + REACH_PX &&
        y > table.top - REACH_PX &&
        y < table.bottom + REACH_PX;
      if (!isNear) {
        setSpot(undefined);
      }
    }
  });

  const handlePointerLeave = useEffectEvent(() => {
    if (!isTouch() && !isBusy()) {
      setSpot(undefined);
    }
  });

  const handleTransaction = useEffectEvent(() => {
    if (isTouch()) {
      if (!isBusy()) {
        showAt(editor.isFocused ? getPlaceAtCursor() : undefined);
      }
    } else if (spot && !dragging) {
      showAt(spot);
    }
  });

  const handleScroll = useEffectEvent(() => {
    if (spot) {
      showAt(spot);
    }
  });

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const place = getPlaceAtCursor();
    if (place && event.key === "/" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      showAt(place);
      setMenu("cell");
    }
  });

  useEffect(() => {
    if (editor.isDestroyed) {
      return;
    }
    const frame = getFrame(editor);
    const { dom } = editor.view;
    const onPointerMove = (event: globalThis.PointerEvent) =>
      handlePointerMove(event);
    const onPointerLeave = () => handlePointerLeave();
    const onTransaction = () => handleTransaction();
    const onScroll = () => handleScroll();
    const onKeyDown = (event: KeyboardEvent) => handleKeyDown(event);
    frame.addEventListener("pointermove", onPointerMove);
    frame.addEventListener("pointerleave", onPointerLeave);
    // Of a table, which does not bubble.
    dom.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    dom.addEventListener("keydown", onKeyDown);
    editor.on("transaction", onTransaction);
    editor.on("blur", onTransaction);
    editor.on("focus", onTransaction);
    return () => {
      frame.removeEventListener("pointermove", onPointerMove);
      frame.removeEventListener("pointerleave", onPointerLeave);
      dom.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
      dom.removeEventListener("keydown", onKeyDown);
      editor.off("transaction", onTransaction);
      editor.off("blur", onTransaction);
      editor.off("focus", onTransaction);
    };
  }, [editor]);

  const table = spot && editor.state.doc.nodeAt(spot.pos);
  if (!spot || table?.type.name !== "table") {
    return null;
  }
  const size = getTableSize(table);

  function apply(change: TableChange | null, onChange?: () => void) {
    if (change && spot) {
      applyTableChange(editor.view, spot.pos, change, onChange);
      editor.view.focus();
      showAt(getPlaceAtCursor());
    }
  }
  const insert = (axis: Axis, index: number) =>
    apply(insertInTable(editor.state, spot, axis, index));

  const gripProps = {
    editor,
    spot,
    dragging: dragging !== undefined,
    onDrag: setDragging,
    onOpen: setMenu,
    onMove: (axis: Axis, to: number, onChange: () => void) =>
      apply(moveInTable(editor.state, spot, axis, to), onChange),
  };
  const middle = (spot.cell.left + spot.cell.right) / 2;
  const isColumnInSight = middle > spot.table.left && middle < spot.table.right;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {!dragging &&
        [spot.column - 1, spot.column].map((column) => {
          const { left } =
            column < spot.column ? spot.cell : { left: spot.cell.right };
          const isInSight =
            left > spot.table.left && left < spot.table.right + 2;
          return (
            column >= 0 &&
            isInSight && (
              <ColumnEdge
                key={column}
                editor={editor}
                spot={spot}
                column={column}
                left={left}
                onDrag={setResizing}
                onMove={() => showAt(spot)}
              />
            )
          );
        })}
      {!dragging && !resizing && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Add column at the end"
            title="Add column"
            className={cn(addClass, "w-5 pointer-coarse:w-3.5")}
            style={{
              left: spot.table.right + 2,
              top: spot.table.top,
              height: spot.table.bottom - spot.table.top,
            }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insert("column", size.column)}
          >
            <PlusIcon className="size-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Add row at the end"
            title="Add row"
            className={cn(addClass, "h-5")}
            style={{
              left: spot.table.left,
              top: spot.table.bottom + 2,
              width: spot.table.right - spot.table.left,
            }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insert("row", size.row)}
          >
            <PlusIcon className="size-3.5" />
          </button>
        </>
      )}
      {isColumnInSight && !resizing && (
        <TableGrip
          ref={columnGrip}
          axis="column"
          open={menu === "column"}
          style={{ left: middle, top: spot.table.top }}
          {...gripProps}
        />
      )}
      <TableGrip
        ref={rowGrip}
        axis="row"
        open={menu === "row"}
        style={{
          left: spot.table.left,
          top: (spot.cell.top + spot.cell.bottom) / 2,
        }}
        {...gripProps}
      />
      <Menu
        open={menu !== undefined}
        onOpenChange={(open) => !open && setMenu(undefined)}
      >
        <MenuContent
          anchor={
            menu === "cell"
              ? () =>
                  getCells(editor.view, spot.pos)[spot.row]?.[spot.column] ??
                  null
              : menu === "row"
                ? rowGrip
                : columnGrip
          }
          finalFocus={() => {
            focusEditor(editor);
            return false;
          }}
        >
          <TableMenuItems
            editor={editor}
            spot={spot}
            table={table}
            menu={menu}
            onChange={apply}
            onAdjust={() => showAt(spot)}
          />
        </MenuContent>
      </Menu>
    </div>
  );
}
