import { getSchema } from "@tiptap/core";
import { Node } from "@tiptap/pm/model";
import { EditorState, NodeSelection, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import {
  deleteBlock,
  getBlockAt,
  getBlocks,
  moveBlock,
  moveBlockByStep,
} from "@/lib/editor/blocks/move-block";
import { contentExtensions } from "@/lib/editor/extensions";

const schema = getSchema(contentExtensions);
const { nodes } = schema;
const p = (text: string) => nodes.paragraph.create(null, schema.text(text));
const h = (text: string) => nodes.heading.create(null, schema.text(text));
const li = (text: string, ...inside: Node[]) =>
  nodes.listItem.create(null, [p(text), ...inside]);
const todo = (text: string) =>
  nodes.taskItem.create({ checked: true }, p(text));
const ul = (...items: Node[]) => nodes.bulletList.create(null, items);
const ol = (...items: Node[]) => nodes.orderedList.create(null, items);
const tasks = (...items: Node[]) => nodes.taskList.create(null, items);
const toggle = (open: boolean, title: string, ...inside: Node[]) =>
  nodes.toggle.create({ open }, [p(title), ...inside]);
const stateOf = (...content: Node[]) =>
  EditorState.create({ doc: nodes.doc.create(null, content) });

const SHORT: Record<string, string> = {
  bulletList: "ul",
  orderedList: "ol",
  taskList: "tasks",
  heading: "h",
  toggle: "toggle",
  columns: "columns",
};

/** Writes a document as text, such as "a ul(b c)". */
const print = (node: Node): string =>
  node.isTextblock
    ? (node.type.name === "heading" ? "#" : "") + node.textContent
    : ["doc", "listItem", "taskItem", "column"].includes(node.type.name)
      ? node.children.map(print).join(node.type.name === "doc" ? " " : "/")
      : `${SHORT[node.type.name]}(${node.children.map(print).join(" ")})`;

/** Finds a block by the text of its first line. */
const find = (state: EditorState, text: string) =>
  getBlocks(state.doc).find(
    ({ node }) =>
      (node.isTextblock ? node : node.firstChild!).textContent === text,
  )!;

function move(
  state: EditorState,
  text: string,
  target: string,
  side: "before" | "after",
) {
  const { pos, node } = find(state, target);
  const tr = moveBlock(
    state,
    find(state, text).pos,
    side === "before" ? pos : pos + node.nodeSize,
  );
  tr?.doc.check();
  return tr && print(tr.doc);
}

function step(state: EditorState, text: string, direction: "up" | "down") {
  const tr = moveBlockByStep(state, find(state, text), direction);
  tr?.doc.check();
  return tr && print(tr.doc);
}

describe("getBlocks", () => {
  it("lists top-level blocks and the items of nested lists", () => {
    const { doc } = stateOf(h("a"), ul(li("b", ol(li("c"))), li("d")), p("e"));
    expect(getBlocks(doc).map(({ pos }) => print(doc.nodeAt(pos)!))).toEqual([
      "#a",
      "b/ol(c)",
      "c",
      "d",
      "e",
    ]);
  });
});

describe("blocks in columns", () => {
  const columns = (...inside: Node[][]) =>
    nodes.columns.create(
      null,
      inside.map((blocks) => nodes.column.create(null, blocks)),
    );
  const state = stateOf(p("a"), columns([p("b"), p("c")], [p("d")]), p("e"));

  it("are blocks next to the columns themselves", () => {
    expect(getBlocks(state.doc)).toHaveLength(6);
    const d = find(state, "d");
    expect(getBlockAt(state.doc, d.pos + 1)).toEqual(d);
  });

  it("move within a column, into another one and out of it", () => {
    expect(step(state, "c", "up")).toBe("a columns(c/b d) e");
    expect(move(state, "c", "d", "after")).toBe("a columns(b d/c) e");
    expect(move(state, "a", "d", "before")).toBe("columns(b/c a/d) e");
    expect(step(state, "b", "up")).toBe("a b columns(c d) e");
    expect(step(state, "c", "down")).toBe("a columns(b d) c e");
  });

  it("take an empty column along", () => {
    expect(step(state, "d", "down")).toBe("a columns(b/c) d e");
  });

  it("are passed by others as a whole", () => {
    expect(step(state, "a", "down")).toBe("columns(b/c d) a e");
    expect(step(state, "e", "up")).toBe("a e columns(b/c d)");
  });
});

describe("blocks in a toggle", () => {
  const state = stateOf(p("a"), toggle(true, "t", p("b"), p("c")), p("d"));
  const list = ({ doc }: EditorState) =>
    getBlocks(doc).map(({ node }) => node.firstChild!.textContent);

  it("are listed without its title, unless they are hidden", () => {
    expect(list(state)).toEqual(["a", "t", "b", "c", "d"]);
    expect(list(stateOf(toggle(false, "t", p("b"))))).toEqual(["t"]);
  });

  it("move in and out, but never before the title", () => {
    expect(move(state, "a", "b", "after")).toBe("toggle(t b a c) d");
    expect(move(state, "b", "a", "before")).toBe("b a toggle(t c) d");
    const { pos } = find(state, "t");
    expect(moveBlock(state, 0, pos + 1)).toBeNull();
    expect(move(state, "t", "a", "before")).toBe("toggle(t b c) a d");
  });

  it("pass one block at a time and leave it at its ends", () => {
    expect(step(state, "c", "up")).toBe("a toggle(t c b) d");
    expect(step(state, "b", "up")).toBe("a b toggle(t c) d");
    expect(step(state, "c", "down")).toBe("a toggle(t b) c d");
    expect(step(state, "t", "down")).toBe("a d toggle(t b c)");
    const withList = stateOf(toggle(true, "t", ul(li("b"), li("c"))));
    expect(step(withList, "b", "up")).toBe("toggle(t ul(b) ul(c))");
    const alone = stateOf(toggle(true, "t", ul(li("b"))));
    expect(step(alone, "b", "up")).toBe("ul(b) toggle(t)");
  });
});

describe("getBlockAt", () => {
  it("returns the innermost block", () => {
    const { doc } = stateOf(p("a"), ul(li("b", ul(li("c")))));
    const inner = getBlocks(doc)[2];
    expect(getBlockAt(doc, 1)!.pos).toBe(0);
    expect(getBlockAt(doc, inner.pos + 2)).toEqual(inner);
  });
});

describe("moveBlock", () => {
  it("moves blocks up and down", () => {
    const state = stateOf(p("a"), h("b"), p("c"));
    expect(move(state, "c", "a", "before")).toBe("c a #b");
    expect(move(state, "a", "c", "after")).toBe("#b c a");
    expect(move(state, "a", "b", "after")).toBe("#b a c");
  });

  it("does nothing when the block would stay where it is", () => {
    const state = stateOf(p("a"), p("b"));
    expect(move(state, "a", "b", "before")).toBeNull();
    expect(move(state, "b", "a", "after")).toBeNull();
  });

  it("does not move a block into itself", () => {
    const state = stateOf(ul(li("a", ul(li("b")))));
    expect(move(state, "a", "b", "after")).toBeNull();
  });

  it("moves items within and between lists", () => {
    const state = stateOf(ul(li("a"), li("b", ul(li("c")))), ol(li("d")));
    expect(move(state, "a", "b", "after")).toBe("ul(b/ul(c) a) ol(d)");
    expect(move(state, "a", "c", "after")).toBe("ul(b/ul(c a)) ol(d)");
    expect(move(state, "c", "d", "before")).toBe("ul(a b) ol(c d)");
  });

  it("turns items into the kind of list they move to", () => {
    const state = stateOf(tasks(todo("a")), ul(li("b")));
    expect(move(state, "a", "b", "after")).toBe("ul(b a)");
    expect(move(state, "b", "a", "before")).toBe("tasks(b a)");
  });

  it("keeps the kind of list outside of one", () => {
    const state = stateOf(p("a"), tasks(todo("b"), todo("c")));
    expect(move(state, "c", "a", "before")).toBe("tasks(c) a tasks(b)");
  });

  it("turns a paragraph into an item, but no other block", () => {
    const state = stateOf(p("a"), h("b"), ul(li("c")));
    expect(move(state, "a", "c", "after")).toBe("#b ul(c a)");
    expect(move(state, "b", "c", "before")).toBeNull();
  });

  it("puts the cursor into the moved block", () => {
    const state = stateOf(p("a"), p("b"), p("c"));
    const tr = moveBlock(state, 0, state.doc.content.size)!;
    expect(tr.selection.$from.parent.textContent).toBe("a");
  });

  it("selects a task that was moved, not what follows it", () => {
    const task = nodes.task.create({ id: "1" });
    const state = stateOf(task, p("a"), nodes.task.create({ id: "2" }));
    const { selection } = moveBlock(state, 0, 4)!;
    expect(selection).toBeInstanceOf(NodeSelection);
    expect((selection as NodeSelection).node).toBe(task);
  });
});

describe("moveBlockByStep", () => {
  it("passes one block at a time and stops at the ends", () => {
    const state = stateOf(p("a"), ul(li("b"), li("c")), p("d"));
    expect(step(state, "a", "down")).toBe("ul(b c) a d");
    expect(step(state, "a", "up")).toBeNull();
    expect(step(state, "d", "down")).toBeNull();
    expect(step(state, "c", "up")).toBe("a ul(c b) d");
  });

  it("moves an item out of its list and on", () => {
    const state = stateOf(p("a"), ul(li("b"), li("c")));
    expect(step(state, "b", "up")).toBe("a ul(b) ul(c)");
    expect(step(stateOf(p("a"), ul(li("b"))), "b", "up")).toBe("ul(b) a");
    expect(step(stateOf(ul(li("b"))), "b", "down")).toBeNull();
  });

  it("moves an item out of a nested list", () => {
    const state = stateOf(ul(li("a", ul(li("b"))), li("c")));
    expect(step(state, "b", "down")).toBe("ul(a b c)");
    expect(step(state, "b", "up")).toBe("ul(b a c)");
  });
});

describe("the cursor", () => {
  it.each([
    ["a paragraph", [p("ab"), p("target")]],
    ["an item that gets its own list", [ul(li("ab"), li("c")), p("target")]],
    ["a paragraph that becomes an item", [p("ab"), ul(li("target"))]],
  ])("stays where it was in %s", (_, content) => {
    const state = stateOf(...content);
    const { pos, node } = find(state, "ab");
    const cursor = pos + (node.isTextblock ? 2 : 3);
    const target = find(state, "target");
    const tr = moveBlock(
      state.apply(
        state.tr.setSelection(TextSelection.create(state.doc, cursor)),
      ),
      pos,
      target.pos + target.node.nodeSize,
    )!;
    const { $from } = tr.selection;
    expect([$from.parent.textContent, $from.parentOffset]).toEqual(["ab", 1]);
  });
});

describe("deleteBlock", () => {
  it("also removes the list of the last item", () => {
    const state = stateOf(p("a"), ul(li("b", ul(li("c")))));
    expect(print(deleteBlock(state.tr, find(state, "c").pos).doc)).toBe(
      "a ul(b)",
    );
    expect(print(deleteBlock(state.tr, find(state, "b").pos).doc)).toBe("a");
  });
});
