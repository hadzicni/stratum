import { useRef, type CSSProperties, type Ref } from "react";
import type { Editor } from "@tiptap/core";
import { GripHorizontalIcon, GripVerticalIcon } from "lucide-react";

import type { Box } from "@/components/editor/position";
import { liftInTable } from "@/components/editor/table/table-motion";
import type { Axis, TablePlace } from "@/lib/editor/table";
import { cn } from "@/lib/utils";

/** A cell and where it and its table are, within the frame of the editor. */
export type Spot = TablePlace & { cell: Box; table: Box };

const DRAG_AFTER_PX = 4;
/** Moves a row or column when it is dragged, and opens its menu with a click. */
export function TableGrip({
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
