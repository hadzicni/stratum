import type { Node, ResolvedPos } from "@tiptap/pm/model";
import {
  NodeSelection,
  Selection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";

/** The kind of item each kind of list contains. */
const ITEM_OF_LIST: Record<string, string> = {
  bulletList: "listItem",
  orderedList: "listItem",
  taskList: "taskItem",
};
const ITEMS = new Set(Object.values(ITEM_OF_LIST));

const isList = (node: Node) => node.type.name in ITEM_OF_LIST;

/** A block that can be moved as a whole: at the top level, or a list item. */
export type Block = { pos: number; node: Node };

/**
 * Lists what can be moved, outer blocks first. Lists are left out, because
 * their items move one by one.
 */
export function getBlocks(doc: Node): Block[] {
  const blocks: Block[] = [];
  const visitList = (list: Node, start: number) =>
    list.forEach((item, offset) => {
      const pos = start + offset;
      blocks.push({ pos, node: item });
      item.forEach((child, childOffset) => {
        if (isList(child)) {
          visitList(child, pos + 1 + childOffset + 1);
        }
      });
    });
  doc.forEach((node, pos) => {
    if (isList(node)) {
      visitList(node, pos + 1);
    } else {
      blocks.push({ pos, node });
    }
  });
  return blocks;
}

/** Returns the innermost block around a position. */
export function getBlockAt(doc: Node, pos: number): Block | undefined {
  return getBlocks(doc).findLast(
    (block) => block.pos <= pos && pos <= block.pos + block.node.nodeSize,
  );
}

/** Adapts a block to the place it moves to, or returns null if it cannot. */
function fitBlock(target: ResolvedPos, node: Node, list: Node): Node | null {
  const { parent } = target;
  const index = target.index();
  const { nodes } = node.type.schema;
  const fits = (candidate: Node | null) =>
    candidate && parent.canReplaceWith(index, index, candidate.type)
      ? candidate
      : null;

  const itemType = nodes[ITEM_OF_LIST[parent.type.name]];
  if (ITEMS.has(node.type.name)) {
    if (itemType) {
      return node.type === itemType
        ? node
        : itemType.createChecked(null, node.content);
    }
    // Outside of a list, the item takes a list of its own along.
    return fits(list.type.create(null, node));
  }
  if (itemType) {
    return node.type.name === "paragraph" ? itemType.create(null, node) : null;
  }
  return fits(node);
}

/** Returns a block as it will be after a move, or null if it cannot move. */
export function getMovedBlock(doc: Node, from: number, to: number) {
  const node = doc.nodeAt(from);
  if (!node || (to >= from && to <= from + node.nodeSize)) {
    return null;
  }
  return fitBlock(doc.resolve(to), node, doc.resolve(from).parent);
}

/** Moves the block at one position to another one, or returns null. */
export function moveBlock(
  state: EditorState,
  from: number,
  to: number,
): Transaction | null {
  const moved = getMovedBlock(state.doc, from, to);
  if (!moved) {
    return null;
  }
  const tr = state.tr.insert(to, moved);
  deleteBlock(tr, tr.mapping.map(from));
  const pos = tr.mapping.slice(1).map(to, 1);
  const selection = moved.isAtom
    ? NodeSelection.create(tr.doc, pos)
    : Selection.near(tr.doc.resolve(pos + 1));
  return tr.setSelection(selection).scrollIntoView();
}

/** Deletes the block at a position, with the lists that it leaves empty. */
export function deleteBlock(tr: Transaction, pos: number): Transaction {
  const source = tr.doc.resolve(pos);
  let start = pos;
  let end = pos + tr.doc.nodeAt(pos)!.nodeSize;
  for (
    let depth = source.depth;
    depth > 0 &&
    source.node(depth).childCount === 1 &&
    isList(source.node(depth));
    depth -= 1
  ) {
    start = source.before(depth);
    end = source.after(depth);
  }
  return tr.delete(start, end);
}

/** Moves a block past the one before or after it, also out of its list. */
export function moveBlockByStep(
  state: EditorState,
  { pos, node }: Block,
  step: "up" | "down",
): Transaction | null {
  const place = state.doc.resolve(pos);
  const past = (from: ResolvedPos, start: number, end: number) => {
    const sibling = from.parent.maybeChild(
      from.index() + (step === "up" ? -1 : 1),
    );
    return (
      sibling &&
      (step === "up" ? start - sibling.nodeSize : end + sibling.nodeSize)
    );
  };

  let target = past(place, pos, pos + node.nodeSize);
  if (target === null && place.depth > 0) {
    const start = place.before();
    const list = state.doc.resolve(start);
    if (list.depth > 0) {
      // Out of a nested list, next to the item that contains it.
      target = step === "up" ? list.before() : list.after();
    } else if (place.parent.childCount > 1) {
      target = step === "up" ? start : place.after();
    } else {
      // The only item already stands on its own, so it passes the next block.
      target = past(list, start, place.after());
    }
  }
  return target === null ? null : moveBlock(state, pos, target);
}
