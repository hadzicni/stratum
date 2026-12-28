import { Extension } from "@tiptap/core";
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "@tiptap/extension-table";
import {
  Fragment,
  Slice,
  type Attrs,
  type Node,
  type ResolvedPos,
} from "@tiptap/pm/model";
import {
  Plugin,
  Selection,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

const BLOCKS =
  "address,article,blockquote,dd,div,dl,dt,h1,h2,h3,h4,h5,h6,li,ol,p,pre,section,table,td,th,tr,ul";

/** Turns what a pasted cell has, such as a list, into lines of text. */
function getCellLines(cell: HTMLElement): HTMLElement {
  const { ownerDocument: document } = cell;
  const lines = document.createElement("div");
  let isNew = true;
  const add = (parent: Element) => {
    for (const child of parent.childNodes) {
      const element = child.nodeType === 1 ? (child as Element) : null;
      const isBlock = !!element?.matches(BLOCKS);
      if (element && (isBlock || element.querySelector(BLOCKS))) {
        isNew ||= isBlock;
        add(element);
        isNew ||= isBlock;
      } else if (element || child.textContent?.trim() || !isNew) {
        if (isNew) {
          lines.append(document.createElement("p"));
          isNew = false;
        }
        lines.lastElementChild!.append(child.cloneNode(true));
      }
    }
  };
  add(cell);
  return lines;
}

/** Where the text of a cell is. Null stands for the left. */
export const ALIGNMENTS = [null, "center", "right"] as const;
export type Alignment = (typeof ALIGNMENTS)[number];

const parseAlignment = (element: HTMLElement): Alignment => {
  const value = element.style.textAlign || element.getAttribute("align");
  return ALIGNMENTS.find((alignment) => alignment === value) ?? null;
};

/** The widths of columns in pixels, which also fit on a phone. */
export const COLUMN_WIDTH = { min: 64, max: 1200, initial: 160 };
export const toColumnWidth = (width: number): number =>
  Math.round(Math.min(Math.max(width, COLUMN_WIDTH.min), COLUMN_WIDTH.max));

const range = (length: number): number[] =>
  Array.from({ length }, (_, index) => index);

/** Cells only have text and are never joined, which keeps tables simple. */
const getCell = (tag: "td" | "th") => ({
  content: "paragraph+",
  parseHTML: () => [{ tag, contentElement: getCellLines }],
  addAttributes() {
    const fixed = (value: unknown) => ({
      default: value,
      parseHTML: () => value,
      rendered: false,
    });
    return {
      colspan: fixed(1),
      rowspan: fixed(1),
      colwidth: fixed(null),
      align: {
        default: null,
        parseHTML: parseAlignment,
        renderHTML: ({ align }: Attrs) =>
          align ? { style: `text-align: ${align}` } : {},
      },
    };
  },
});

/** The box around the table lets a wide one scroll. */
const PageTable = Table.extend({
  addAttributes() {
    return {
      /** One for each column once the user has changed one of them. */
      widths: {
        default: null,
        parseHTML: (element) => {
          const value = element.getAttribute("data-widths");
          return value && /^\d{1,4}(,\d{1,4}){0,99}$/.test(value)
            ? value.split(",").map((width) => toColumnWidth(Number(width)))
            : null;
        },
        rendered: false,
      },
    };
  },
  renderHTML({ node }) {
    const widths = getColumnWidths(node);
    if (!widths) {
      return ["div", { "data-table": "" }, ["table", {}, ["tbody", {}, 0]]];
    }
    return [
      "div",
      { "data-table": "", "data-fixed": "" },
      [
        "table",
        {
          "data-widths": widths.join(","),
          style: `width: ${getSum(widths)}px`,
        },
        [
          "colgroup",
          {},
          ...widths.map((width) => ["col", { style: `width: ${width}px` }]),
        ],
        ["tbody", {}, 0],
      ],
    ];
  },
}).configure({ View: null });

export const tableExtensions = [
  PageTable,
  TableRow,
  TableHeader.extend(getCell("th")),
  TableCell.extend(getCell("td")),
];

export type Axis = "row" | "column";
/** Counted from 0. */
export type CellPlace = { row: number; column: number };
export type TablePlace = CellPlace & { pos: number };

/** Whether a position is in a table, where there is only text. */
export const isInTable = ($pos: ResolvedPos): boolean =>
  /^table(Cell|Header)$/.test($pos.node(-1)?.type.name ?? "");

/** Returns the table around a position and the cell in it. */
export function getTablePlace($pos: ResolvedPos): TablePlace | null {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    if ($pos.node(depth).type.name === "table") {
      return {
        pos: $pos.before(depth),
        row: $pos.index(depth),
        column: $pos.depth > depth ? $pos.index(depth + 1) : 0,
      };
    }
  }
  return null;
}

/** Returns the position of a cell, or null if there is none. */
export function getCellPos(
  doc: Node,
  { pos, row, column }: TablePlace,
): number | null {
  const table = doc.nodeAt(pos);
  const cells = table?.type.name === "table" ? table.maybeChild(row) : null;
  if (!table || !cells?.maybeChild(column)) {
    return null;
  }
  let cellPos = pos + 2;
  for (let index = 0; index < row; index += 1) {
    cellPos += table.child(index).nodeSize;
  }
  for (let index = 0; index < column; index += 1) {
    cellPos += cells.child(index).nodeSize;
  }
  return cellPos;
}

export const getTableSize = (table: Node) => ({
  row: table.childCount,
  column: table.firstChild?.childCount ?? 0,
});

export const getSum = (widths: number[]): number =>
  widths.reduce((sum, width) => sum + width, 0);

/** The width of each column, or null as long as they fit the page by themselves. */
export function getColumnWidths(table: Node): number[] | null {
  const { widths } = table.attrs;
  // Cells that were pasted may have added a column.
  return (
    widths &&
    range(getTableSize(table).column).map(
      (column) => widths[column] ?? COLUMN_WIDTH.initial,
    )
  );
}

/** Whether the first row names the columns. */
export function hasHeader(table: Node): boolean {
  let header = true;
  table.firstChild?.forEach(({ type }) => {
    header &&= type.name === "tableHeader";
  });
  return header;
}

/** Where a cell was before a change, or null for a new one. */
type Origin = CellPlace | null;

export type TableChange = {
  tr: Transaction;
  /** Row by row, where each cell comes from. */
  origins: Origin[][];
  /** The row or column that was moved, by its new index. */
  moved?: { axis: Axis; to: number };
};

/** Changes the order of rows or columns, where null stands for a new one. */
function rebuild(
  state: EditorState,
  pos: number,
  { row: rows, column: columns }: Record<Axis, (number | null)[]>,
  cursor: CellPlace,
  header?: boolean,
): TableChange {
  const table = state.doc.nodeAt(pos)!;
  const { nodes } = state.schema;
  const withHeader = header ?? hasHeader(table);
  const origins = rows.map((row) =>
    columns.map((column): Origin =>
      row === null || column === null ? null : { row, column },
    ),
  );
  const widths = getColumnWidths(table);
  const changed = table.type.create(
    {
      widths:
        widths &&
        columns.map((column) =>
          column === null ? COLUMN_WIDTH.initial : widths[column],
        ),
    },
    origins.map((places, index) => {
      // The header stays the first row, no matter which one that is.
      const type =
        withHeader && index === 0 ? nodes.tableHeader : nodes.tableCell;
      return nodes.tableRow.create(
        null,
        places.map((origin, index) => {
          const old =
            origin && table.child(origin.row).maybeChild(origin.column);
          return old?.type === type
            ? old
            : type.create(
                { align: getAlignment(table, columns[index]) },
                old?.content ?? nodes.paragraph.create(),
              );
        }),
      );
    }),
  );

  const { $from } = state.selection;
  const place = getTablePlace($from);
  const offset =
    place?.pos === pos &&
    (origins[cursor.row]?.[cursor.column]?.row ?? -1) === place.row &&
    origins[cursor.row][cursor.column]?.column === place.column
      ? $from.pos - getCellPos(state.doc, place)!
      : null;
  const tr = state.tr.replaceWith(pos, pos + table.nodeSize, changed);
  const start = getCellPos(tr.doc, { pos, ...cursor })!;
  tr.setSelection(
    offset === null
      ? Selection.near(tr.doc.resolve(start + 1))
      : TextSelection.create(tr.doc, start + offset),
  );
  return { tr, origins };
}

/** The orders of a table that stays as it is. */
const getOrders = (table: Node): Record<Axis, (number | null)[]> => {
  const size = getTableSize(table);
  return { row: range(size.row), column: range(size.column) };
};

const getTable = (state: EditorState, pos: number): Node | null => {
  const table = state.doc.nodeAt(pos);
  return table?.type.name === "table" ? table : null;
};

/** Adds an empty row or column before the one at an index, or at the end. */
export function insertInTable(
  state: EditorState,
  { pos, ...place }: TablePlace,
  axis: Axis,
  index: number,
): TableChange | null {
  const table = getTable(state, pos);
  if (!table) {
    return null;
  }
  const orders = getOrders(table);
  orders[axis].splice(index, 0, null);
  return rebuild(state, pos, orders, { ...place, [axis]: index });
}

/** Moves the row or column of a cell to an index, with the cursor. */
export function moveInTable(
  state: EditorState,
  { pos, ...place }: TablePlace,
  axis: Axis,
  to: number,
): TableChange | null {
  const table = getTable(state, pos);
  const from = place[axis];
  if (!table || to === from || to < 0 || to >= getTableSize(table)[axis]) {
    return null;
  }
  const orders = getOrders(table);
  orders[axis].splice(to, 0, ...orders[axis].splice(from, 1));
  return {
    ...rebuild(state, pos, orders, { ...place, [axis]: to }),
    moved: { axis, to },
  };
}

/** Deletes the row or column of a cell. The last one takes the table with it. */
export function deleteFromTable(
  state: EditorState,
  { pos, ...place }: TablePlace,
  axis: Axis,
): TableChange | null {
  const table = getTable(state, pos);
  if (!table) {
    return null;
  }
  const orders = getOrders(table);
  orders[axis].splice(place[axis], 1);
  if (orders[axis].length === 0) {
    const tr = state.tr.replaceWith(
      pos,
      pos + table.nodeSize,
      state.schema.nodes.paragraph.create(),
    );
    return {
      tr: tr.setSelection(TextSelection.create(tr.doc, pos + 1)),
      origins: [],
    };
  }
  return rebuild(state, pos, orders, {
    ...place,
    [axis]: Math.min(place[axis], orders[axis].length - 1),
  });
}

/** Makes the first row the header, or a row like the others. */
export function toggleTableHeader(
  state: EditorState,
  { pos, ...place }: TablePlace,
): TableChange | null {
  const table = getTable(state, pos);
  return (
    table && rebuild(state, pos, getOrders(table), place, !hasHeader(table))
  );
}

/** Where the text of a column is, which its first cell says. */
export const getAlignment = (table: Node, column: number | null): Alignment =>
  (column !== null && table.firstChild?.maybeChild(column)?.attrs.align) ||
  null;

/** Puts the text of a column to one side of it, or into the middle. */
export function alignColumn(
  state: EditorState,
  { pos, column }: TablePlace,
  align: Alignment,
): Transaction {
  const { tr } = state;
  for (let row = 0; ; row += 1) {
    const cell = getCellPos(state.doc, { pos, row, column });
    if (cell === null) {
      return tr;
    }
    tr.setNodeAttribute(cell, "align", align);
  }
}

/** Gives the columns a width, or lets them fit the page by themselves with null. */
export const setColumnWidths = (
  state: EditorState,
  pos: number,
  widths: number[] | null,
): Transaction =>
  state.tr.setNodeAttribute(pos, "widths", widths && widths.map(toColumnWidth));

/** Moves the row or column with the cursor. */
export const TableKeys = Extension.create<{
  /** Applies a change, for example with motion. */
  apply: (view: EditorView, pos: number, change: TableChange) => void;
}>({
  name: "tableKeys",
  // Before the keys that move the whole block.
  priority: 200,
  addOptions: () => ({ apply: (view, _, { tr }) => view.dispatch(tr) }),
  addKeyboardShortcuts() {
    const move = (axis: Axis, step: 1 | -1) => () => {
      const { state, view } = this.editor;
      const place = getTablePlace(state.selection.$from);
      const change =
        place && moveInTable(state, place, axis, place[axis] + step);
      if (change) {
        this.options.apply(view, place.pos, change);
      }
      // At the top and the bottom, the table moves on as a block.
      return !!change || (!!place && axis === "column");
    };
    return {
      // Behind the last cell, there is a new row that looks like the others.
      Tab: () => {
        const { state, view } = this.editor;
        const place = getTablePlace(state.selection.$from);
        const table = place && state.doc.nodeAt(place.pos);
        const size = table && getTableSize(table);
        if (
          !size ||
          place.row < size.row - 1 ||
          place.column < size.column - 1
        ) {
          return false;
        }
        const start = { ...place, column: 0 };
        const change = insertInTable(state, start, "row", size.row);
        if (change) {
          this.options.apply(view, place.pos, change);
        }
        return true;
      },
      "Alt-Shift-ArrowUp": move("row", -1),
      "Alt-Shift-ArrowDown": move("row", 1),
      "Alt-Shift-ArrowLeft": move("column", -1),
      "Alt-Shift-ArrowRight": move("column", 1),
    };
  },
});

/**
 * Turns pasted blocks into lines of text, which is all a cell can have. Returns null
 * if there is nothing to change, as for the cells of another table.
 */
export function toCellText(slice: Slice): Slice | null {
  const { content } = slice;
  const first = content.firstChild;
  let isText = true;
  content.forEach(({ type, isInline }) => {
    isText &&= isInline || type.name === "paragraph";
  });
  if (!first || isText || (content.childCount === 1 && isTablePart(first))) {
    return null;
  }
  const { paragraph } = first.type.schema.nodes;
  const { schema } = paragraph;
  const lines: Node[] = [];
  content.descendants((node) => {
    if (node.type.spec.code) {
      for (const line of node.textContent.split("\n")) {
        lines.push(paragraph.create(null, line ? schema.text(line) : null));
      }
    } else if (node.isTextblock) {
      lines.push(paragraph.create(null, node.content));
    }
    return !node.isTextblock;
  });
  return lines.length > 0 ? new Slice(Fragment.from(lines), 1, 1) : Slice.empty;
}

const isTablePart = ({ type }: Node): boolean => type.name.startsWith("table");

/** Keeps a table whole when blocks are pasted or dropped into a cell. */
export const TablePaste = Extension.create({
  name: "tablePaste",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        handlePaste({ state, dispatch }, _, slice) {
          const text = isInTable(state.selection.$from) && toCellText(slice);
          if (!text) {
            return false;
          }
          dispatch(
            state.tr
              .replaceSelection(text)
              .scrollIntoView()
              .setMeta("paste", true)
              .setMeta("uiEvent", "paste"),
          );
          return true;
        },
        handleDrop(view, event, slice, moved) {
          const text = toCellText(slice);
          const at = view.posAtCoords({
            left: event.clientX,
            top: event.clientY,
          });
          if (!text || !at) {
            return false;
          }
          const { tr } = view.state;
          if (moved) {
            tr.deleteSelection();
          }
          const pos = tr.mapping.map(at.pos);
          if (!isInTable(tr.doc.resolve(pos))) {
            return false;
          }
          view.dispatch(
            tr.replaceRange(pos, pos, text).setMeta("uiEvent", "drop"),
          );
          return true;
        },
      },
    }),
  ],
});
