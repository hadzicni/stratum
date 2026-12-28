import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

import {
  getCellPos,
  getSum,
  getTablePlace,
  setColumnWidths,
  toColumnWidth,
  type Axis,
  type TableChange,
} from "@/lib/editor/table";
import { getTiming } from "@/lib/motion/motion";

type Cells = HTMLElement[][];

/** The box around a table, which scrolls. */
export function getTableElement(
  view: EditorView,
  pos: number,
): HTMLElement | null {
  const element = view.nodeDOM(pos);
  return element instanceof HTMLElement && element.matches("[data-table]")
    ? element
    : null;
}

/** The elements of the cells, row by row. */
export const getCells = (view: EditorView, pos: number): Cells =>
  [...(getTableElement(view, pos)?.querySelectorAll("tr") ?? [])].map((row) =>
    [...row.children].filter((cell) => cell instanceof HTMLElement),
  );

/** How a cell looks that passes over the others, with a line on both sides. */
function lift(cell: HTMLElement, axis: Axis): Keyframe {
  const line = (offset: string) =>
    `${axis === "row" ? `0 ${offset}` : `${offset} 0`} 0 color-mix(in oklab, var(--foreground) 22%, transparent)`;
  return {
    position: "relative",
    zIndex: 1,
    background: cell.matches("th")
      ? "var(--muted)"
      : "color-mix(in oklab, var(--background), var(--foreground) 3%)",
    boxShadow: `${line("1px")}, ${line("-1px")}`,
  };
}

/** Lets the cells slide from where they were seen to their new places. */
export function applyTableChange(
  view: EditorView,
  pos: number,
  { tr, origins, moved }: TableChange,
  /** Called once the places are known that the cells were seen at. */
  onChange?: () => void,
) {
  const table = getTableElement(view, pos);
  const scrolled = table?.scrollLeft ?? 0;
  const before = getCells(view, pos).map((row) =>
    row.map((cell) => cell.getBoundingClientRect()),
  );
  view.dispatch(tr);
  onChange?.();
  const travel = getTiming("travel");
  const calm = getTiming("calm");
  if (!table || !travel || !calm) {
    return;
  }
  const shift = (getTableElement(view, pos)?.scrollLeft ?? scrolled) - scrolled;
  const places = getCells(view, pos).flatMap((row, rowIndex) =>
    row.map((cell, columnIndex) => {
      const origin = origins[rowIndex]?.[columnIndex];
      const isLead =
        !!moved && moved.to === (moved.axis === "row" ? rowIndex : columnIndex);
      return {
        cell,
        isLead,
        from: origin && before[origin.row]?.[origin.column],
        now: cell.getBoundingClientRect(),
      };
    }),
  );
  for (const { cell, isLead, from, now } of places) {
    if (!from) {
      cell.animate([{ opacity: 0 }, {}], {
        ...calm,
        delay: 60,
        fill: "backwards",
      });
      continue;
    }
    const x = from.left - now.left - shift;
    const y = from.top - now.top;
    if (Math.hypot(x, y) >= 1) {
      const lifted = isLead && moved && lift(cell, moved.axis);
      cell.animate(
        [
          { ...lifted, transform: `translate(${x}px, ${y}px)` },
          { ...lifted, transform: "none" },
        ],
        isLead ? travel : calm,
      );
    }
  }
}

type Point = { x: number; y: number };

/** Lets a row or column follow the pointer, while the others make room for it. */
export function liftInTable(
  view: EditorView,
  pos: number,
  axis: Axis,
  from: number,
) {
  const cells = getCells(view, pos);
  const count = axis === "row" ? cells.length : (cells[0]?.length ?? 0);
  const lines = Array.from({ length: count }, (_, index) =>
    axis === "row"
      ? cells[index]
      : cells.flatMap((row) => row.slice(index, index + 1)),
  );
  const boxes = lines.map(([cell]) => {
    const { left, top, width, height } = cell.getBoundingClientRect();
    return axis === "row"
      ? { start: top, size: height }
      : { start: left, size: width };
  });
  const translate = (way: number) =>
    axis === "row" ? `translateY(${way}px)` : `translateX(${way}px)`;
  // Styles on the elements would look like changes of the text to the editor.
  const animations = new Set<Animation>();
  const shifts = boxes.map(() => 0);
  let to = from;

  function show(index: number, way: number, duration: number) {
    for (const cell of lines[index]) {
      const frame = {
        ...(index === from && lift(cell, axis)),
        transform: translate(way),
      };
      animations.add(
        cell.animate([frame], {
          duration,
          easing: getTiming("calm")?.easing ?? "linear",
          fill: "forwards",
        }),
      );
    }
  }

  return {
    move({ x, y }: Point): number {
      const way = axis === "row" ? y : x;
      show(from, way, 0);
      // It takes the place of another one once it covers half of it.
      const edge = boxes[from].start + way + (way > 0 ? boxes[from].size : 0);
      to = boxes.filter(
        ({ start, size }, index) => index !== from && start + size / 2 < edge,
      ).length;
      boxes.forEach((_, index) => {
        const shift =
          index > from && index <= to
            ? -boxes[from].size
            : index < from && index >= to
              ? boxes[from].size
              : 0;
        if (index !== from && shift !== shifts[index]) {
          shifts[index] = shift;
          show(index, shift, getTiming("calm")?.duration ?? 0);
        }
      });
      return to;
    },
    /** Ends it after a change was applied, which goes on from what is seen. */
    end: () => animations.forEach((animation) => animation.cancel()),
    /** Lets everything go back to its place. */
    async cancel() {
      const duration = getTiming("calm")?.duration ?? 0;
      lines.forEach((_, index) => show(index, 0, duration));
      await Promise.allSettled(
        [...animations].map((animation) => animation.finished),
      );
      animations.forEach((animation) => animation.cancel());
    },
  };
}

/** The widths that the columns are seen with. */
export const measureColumns = (view: EditorView, pos: number): number[] =>
  (getCells(view, pos)[0] ?? []).map((cell) =>
    toColumnWidth(cell.getBoundingClientRect().width),
  );

/** Gives the columns their widths, and stays where the table was scrolled to. */
export function applyColumnWidths(
  view: EditorView,
  pos: number,
  widths: number[] | null,
) {
  const scrolled = getTableElement(view, pos)?.scrollLeft ?? 0;
  view.dispatch(setColumnWidths(view.state, pos, widths));
  getTableElement(view, pos)?.scrollTo({ left: scrolled, behavior: "instant" });
}

/** Lets the end of a column follow the pointer. The others keep their widths. */
export function resizeInTable(view: EditorView, pos: number, column: number) {
  const box = getTableElement(view, pos)!;
  const table = box.querySelector("table")!;
  const columns = table.querySelectorAll("col");
  const before = measureColumns(view, pos);
  // The first row says how wide the columns are as long as nothing else does.
  const targets = columns.length > 0 ? [...columns] : getCells(view, pos)[0];
  const room = box.parentElement!.clientWidth;
  let widths = before;
  let animations: Animation[] = [];

  return {
    move(x: number) {
      widths = before.with(column, toColumnWidth(before[column] + x));
      const width = getSum(widths);
      const show = (element: Element, frame: Keyframe) =>
        // Styles on the elements would look like changes of the text to the editor.
        element.animate([frame], { duration: 0, fill: "forwards" });
      const next = [
        show(box, { width: `${Math.min(width, room)}px` }),
        show(table, { tableLayout: "fixed", width: `${width}px` }),
        ...targets.map((target, index) =>
          show(target, {
            width: `${widths[index]}px`,
            minWidth: 0,
            maxWidth: "none",
          }),
        ),
      ];
      animations.forEach((animation) => animation.cancel());
      animations = next;
    },
    end(keeps: boolean) {
      if (keeps && widths !== before) {
        applyColumnWidths(view, pos, widths);
      }
      animations.forEach((animation) => animation.cancel());
    },
  };
}

/** Marks the cell with the cursor. */
export const CurrentCell = Extension.create({
  name: "currentCell",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        decorations({ doc, selection }) {
          const place = selection.empty && getTablePlace(selection.$from);
          const start = place ? getCellPos(doc, place) : null;
          return start === null
            ? null
            : DecorationSet.create(doc, [
                Decoration.node(start, start + doc.nodeAt(start)!.nodeSize, {
                  "data-current": "",
                }),
              ]);
        },
      },
    }),
  ],
});
