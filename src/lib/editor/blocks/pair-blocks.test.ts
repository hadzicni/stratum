import { getSchema } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { EditorState, type Transaction } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import {
  deleteBlock,
  getBlocks,
  moveBlock,
} from "@/lib/editor/blocks/move-block";
import { pairBlocks } from "@/lib/editor/blocks/pair-blocks";
import { contentExtensions } from "@/lib/editor/extensions";

const schema = getSchema(contentExtensions);
const { nodes } = schema;
const p = (text: string) => nodes.paragraph.create(null, schema.text(text));
const li = (text: string) => nodes.listItem.create(null, p(text));
const stateOf = (...content: Node[]) =>
  EditorState.create({ doc: nodes.doc.create(null, content) });

/** Says for each block what it was before, such as "b a* new". */
function print(tr: Transaction) {
  const before = getBlocks(tr.before);
  const after = getBlocks(tr.doc);
  const pairs = pairBlocks(before, after, (pos) => tr.mapping.map(pos));
  return after
    .map(({ pos }) => {
      const old = pairs.before.get(pos);
      const text = before.find((block) => block.pos === old)?.node.textContent;
      return `${text ?? "new"}${pairs.moved.has(pos) ? "*" : ""}`;
    })
    .join(" ");
}

describe("pairBlocks", () => {
  it("follows a block that was moved", () => {
    const state = stateOf(p("a"), p("b"), p("c"));
    expect(print(moveBlock(state, 0, 6)!)).toBe("b a* c");
  });

  it("follows an item within its list", () => {
    const state = stateOf(
      nodes.bulletList.create(null, [li("a"), li("b"), li("c")]),
      p("d"),
    );
    expect(print(moveBlock(state, 11, 1)!)).toBe("c* a b d");
  });

  it("tells new blocks from those that only made room", () => {
    const { tr } = stateOf(p("a"), p("b"));
    expect(print(tr.insert(3, p("x")))).toBe("a new b");
  });

  it("does not take a copy for the original", () => {
    const state = stateOf(p("a"), p("b"));
    expect(print(state.tr.insert(3, state.doc.child(0)))).toBe("a new b");
  });

  it("keeps a block whose text changed", () => {
    const { tr } = stateOf(p("a"), p("b"));
    expect(print(tr.insertText("!", 2))).toBe("a b");
  });

  it("keeps the rest when a block is deleted", () => {
    const { tr } = stateOf(p("a"), p("b"), p("c"));
    expect(print(deleteBlock(tr, 3))).toBe("a c");
  });
});
