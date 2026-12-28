import { mergeAttributes, Node, type CommandProps } from "@tiptap/core";
import type { Node as ProseMirrorNode, ResolvedPos } from "@tiptap/pm/model";
import { Slice } from "@tiptap/pm/model";
import {
  Plugin,
  Selection,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { ReplaceAroundStep } from "@tiptap/pm/transform";

export const MAX_COLUMNS = 4;

/** Where columns next to each other are, and which of them a position is in. */
type ColumnsPlace = { pos: number; node: ProseMirrorNode; index: number };

/** They are never in anything else, so there is only one place to look at. */
export function getColumnsPlace($pos: ResolvedPos): ColumnsPlace | null {
  const node = $pos.depth > 0 ? $pos.node(1) : null;
  return node?.type.name === "columns"
    ? { pos: $pos.before(1), node, index: $pos.index(1) }
    : null;
}

const isEmptyColumn = ({ childCount, firstChild }: ProseMirrorNode) =>
  childCount === 1 &&
  firstChild!.type.name === "paragraph" &&
  firstChild!.content.size === 0;

const createEmptyColumn = (state: EditorState) => {
  const { column, paragraph } = state.schema.nodes;
  return column.create(null, paragraph.create());
};

/** Makes columns with the current line in the first one, or below what it is inside of. */
export const setColumns =
  (count: number) =>
  ({ state, tr }: CommandProps): boolean => {
    const { $from } = tr.selection;
    const { columns, column } = state.schema.nodes;
    const empty = Array.from({ length: count - 1 }, () =>
      createEmptyColumn(state),
    );
    if ($from.depth === 1) {
      const start = $from.before();
      const line = column.create(null, $from.parent);
      tr.replaceWith(
        start,
        $from.after(),
        columns.create(null, [line, ...empty]),
      );
      tr.setSelection(TextSelection.create(tr.doc, $from.pos + 2));
    } else {
      const start = $from.depth > 0 ? $from.after(1) : $from.pos;
      tr.insert(
        start,
        columns.create(null, [createEmptyColumn(state), ...empty]),
      );
      tr.setSelection(TextSelection.create(tr.doc, start + 3));
    }
    return true;
  };

/** Adds an empty column behind the others, with the cursor in it. */
export function addColumn(
  state: EditorState,
  { pos, node }: Pick<ColumnsPlace, "pos" | "node">,
): Transaction | null {
  if (node.childCount >= MAX_COLUMNS) {
    return null;
  }
  const end = pos + node.nodeSize - 1;
  const tr = state.tr.insert(end, createEmptyColumn(state));
  return tr.setSelection(TextSelection.create(tr.doc, end + 2));
}

/** Leaves only what is in the first of the columns at a position. */
const takeOut = (tr: Transaction, pos: number) => {
  const end = pos + tr.doc.nodeAt(pos)!.nodeSize;
  // The blocks themselves stay, and the cursor in them.
  return tr.step(
    new ReplaceAroundStep(pos, end, pos + 2, end - 2, Slice.empty, 0, true),
  );
};

/** Puts what is in the columns one below the other. */
export function removeColumns(
  state: EditorState,
  { pos, node }: Pick<ColumnsPlace, "pos" | "node">,
): Transaction {
  const { tr } = state;
  let start = pos + 1;
  node.forEach((column, _, index) => {
    if (index > 0 && isEmptyColumn(column)) {
      tr.delete(start, start + column.nodeSize);
    } else if (index > 0) {
      tr.join(start);
      start += column.nodeSize - 2;
    } else {
      start += column.nodeSize;
    }
  });
  return takeOut(tr, pos);
}

/** Deletes an empty column, with the cursor in what is before it. */
export function deleteEmptyColumn(state: EditorState): Transaction | null {
  const { empty, $from } = state.selection;
  const place = getColumnsPlace($from);
  if (
    !empty ||
    !place ||
    $from.depth !== 3 ||
    !isEmptyColumn(place.node.child(place.index))
  ) {
    return null;
  }
  const start = $from.before(2);
  const tr = state.tr.delete(start, $from.after(2));
  return tr.setSelection(Selection.near(tr.doc.resolve(start), -1));
}

/** Only one column is none. */
function removeSingleColumns({ doc, tr }: EditorState): Transaction | null {
  const single: number[] = [];
  doc.forEach((node, pos) => {
    if (node.type.name === "columns" && node.childCount === 1) {
      single.unshift(pos);
    }
  });
  single.forEach((pos) => takeOut(tr, pos));
  return single.length > 0 ? tr : null;
}

/** Blocks next to each other. Only the page itself can have them. */
export const Columns = Node.create({
  name: "columns",
  content: `column{1,${MAX_COLUMNS}}`,
  isolating: true,
  parseHTML: () => [{ tag: "div[data-text-columns]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, { "data-text-columns": "" }),
    0,
  ],
  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { state, view } = this.editor;
        const tr = deleteEmptyColumn(state);
        if (tr) {
          view.dispatch(tr);
        }
        return tr !== null;
      },
    };
  },
  addProseMirrorPlugins: () => [
    new Plugin({
      appendTransaction: (transactions, _, state) =>
        transactions.some((tr) => tr.docChanged)
          ? removeSingleColumns(state)
          : null,
    }),
  ],
});

export const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-text-column]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, { "data-text-column": "" }),
    0,
  ],
});

/** The page itself. */
export const PageDocument = Node.create({
  name: "doc",
  topNode: true,
  content: "(block | columns)+",
});
