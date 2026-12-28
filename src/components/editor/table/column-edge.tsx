import { useRef } from "react";
import type { Editor } from "@tiptap/core";

import type { Spot } from "@/components/editor/table/table-grip";
import { resizeInTable } from "@/components/editor/table/table-motion";

/** The line at the end of a column, which changes its width when it is dragged. */
export function ColumnEdge({
  editor,
  spot,
  column,
  left,
  onDrag,
  onMove,
}: {
  editor: Editor;
  spot: Spot;
  column: number;
  left: number;
  onDrag: (dragging: boolean) => void;
  /** Called whenever the column has another width. */
  onMove: () => void;
}) {
  const drag = useRef<{
    x: number;
    resize?: ReturnType<typeof resizeInTable>;
  }>(undefined);

  function end(keeps: boolean) {
    const resize = drag.current?.resize;
    drag.current = undefined;
    if (resize) {
      resize.end(keeps);
      onDrag(false);
      onMove();
    }
  }

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`Change the width of column ${column + 1}`}
      title="Drag to change the width"
      className="group/edge pointer-events-auto absolute flex w-2.25 cursor-col-resize touch-none justify-center pointer-coarse:w-6"
      style={{
        left,
        top: spot.table.top,
        height: spot.table.bottom - spot.table.top,
        // More of it is inside, since the button for a new column is next to the last one.
        translate: "-75%",
      }}
      // Keeps the cursor in the text.
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX };
        }
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current || (!current.resize && event.clientX === current.x)) {
          return;
        }
        if (!current.resize) {
          current.resize = resizeInTable(editor.view, spot.pos, column);
          onDrag(true);
        }
        current.resize.move(event.clientX - current.x);
        onMove();
      }}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
    >
      <span className="h-full w-0.75 rounded-full bg-foreground/45 opacity-0 transition-opacity duration-quick group-hover/edge:opacity-100 group-active/edge:opacity-100 pointer-coarse:opacity-40" />
    </button>
  );
}
