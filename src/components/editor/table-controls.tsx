"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import type { Editor } from "@tiptap/core";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  BetweenHorizontalStartIcon,
  BetweenHorizontalEndIcon,
  BetweenVerticalEndIcon,
  BetweenVerticalStartIcon,
  GripHorizontalIcon,
  GripVerticalIcon,
  PanelTopIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

import {
  focusEditor,
  getFrame,
  toFrame,
  type Box,
} from "@/components/editor/position";
import {
  applyTableChange,
  getCells,
  getTableElement,
  liftInTable,
} from "@/components/editor/table-motion";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
} from "@/components/ui/menu";
import {
  deleteFromTable,
  getTablePlace,
  getTableSize,
  hasHeader,
  insertInTable,
  moveInTable,
  toggleTableHeader,
  type Axis,
  type TableChange,
  type TablePlace,
} from "@/lib/editor/table";
import { cn, isTouch } from "@/lib/utils";

/** A cell and where it and its table are, within the frame of the editor. */
type Spot = TablePlace & { cell: Box; table: Box };

const DRAG_AFTER_PX = 4;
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

  const isBusy = () => menu !== undefined || dragging !== undefined;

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
  const move = (axis: Axis, step: 1 | -1) =>
    apply(moveInTable(editor.state, spot, axis, spot[axis] + step));
  const remove = (axis: Axis) =>
    apply(deleteFromTable(editor.state, spot, axis));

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
      {!dragging && (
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
      {isColumnInSight && (
        <Grip
          ref={columnGrip}
          axis="column"
          open={menu === "column"}
          style={{ left: middle, top: spot.table.top }}
          {...gripProps}
        />
      )}
      <Grip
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
              <MenuItem
                disabled={spot.row === 0}
                onClick={() => move("row", -1)}
              >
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
                  onClick={() => apply(toggleTableHeader(editor.state, spot))}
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
        </MenuContent>
      </Menu>
    </div>
  );
}

/** Moves a row or column when it is dragged, and opens its menu with a click. */
function Grip({
  ref,
  editor,
  spot,
  axis,
  open,
  dragging,
  style,
  onDrag,
  onOpen,
  onMove,
}: {
  ref: Ref<HTMLButtonElement>;
  editor: Editor;
  spot: Spot;
  axis: Axis;
  open: boolean;
  dragging: boolean;
  style: CSSProperties;
  onDrag: (axis?: Axis) => void;
  onOpen: (axis: Axis) => void;
  onMove: (axis: Axis, to: number, onChange: () => void) => void;
}) {
  const drag = useRef<{
    x: number;
    y: number;
    to: number;
    /** Set once the pointer has moved far enough to not be a click. */
    lift?: ReturnType<typeof liftInTable>;
  }>(undefined);
  const Icon = axis === "row" ? GripVerticalIcon : GripHorizontalIcon;

  function end(moves: boolean) {
    const current = drag.current;
    drag.current = undefined;
    if (!current?.lift) {
      return;
    }
    if (moves && current.to !== spot[axis]) {
      onMove(axis, current.to, current.lift.end);
    } else {
      void current.lift.cancel();
    }
    delete document.documentElement.dataset.dragging;
    onDrag(undefined);
  }

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      aria-label={`Move or change ${axis}`}
      aria-expanded={open}
      title="Drag to move, click for more"
      className={cn(
        "pointer-events-auto absolute grid -translate-1/2 cursor-grab touch-none place-items-center rounded-full bg-background text-muted-foreground ring-1 ring-foreground/12 transition-[color,background-color] duration-quick after:absolute after:-inset-1.5 hover:bg-accent hover:text-foreground aria-expanded:bg-primary aria-expanded:text-primary-foreground pointer-coarse:after:-inset-3",
        axis === "row" ? "h-7 w-4" : "h-4 w-7",
        dragging && "opacity-0",
      )}
      style={style}
      // Keeps the cursor in the text.
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            to: spot[axis],
          };
        }
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current) {
          return;
        }
        const x = event.clientX - current.x;
        const y = event.clientY - current.y;
        if (!current.lift) {
          if (Math.hypot(x, y) < DRAG_AFTER_PX) {
            return;
          }
          current.lift = liftInTable(editor.view, spot.pos, axis, spot[axis]);
          document.documentElement.dataset.dragging = "";
          onDrag(axis);
        }
        current.to = current.lift.move({ x, y });
      }}
      onPointerUp={() => {
        if (drag.current && !drag.current.lift) {
          onOpen(axis);
        }
        end(true);
      }}
      onPointerCancel={() => end(false)}
    >
      <Icon className="size-3.5" />
    </button>
  );
}
