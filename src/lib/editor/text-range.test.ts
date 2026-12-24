import { getSchema } from "@tiptap/core";
import { Node } from "@tiptap/pm/model";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "./extensions";
import { getTextRange } from "./text-range";

const { nodes, text } = (() => {
  const schema = getSchema(contentExtensions);
  return { nodes: schema.nodes, text: (value: string) => schema.text(value) };
})();
const p = (value: string) => nodes.paragraph.create(null, text(value));
const docOf = (...content: Node[]) => nodes.doc.create(null, content);
const textOf = (doc: Node) => {
  const range = getTextRange(doc);
  return range && doc.textBetween(range.from, range.to, " ");
};

describe("getTextRange", () => {
  it("reaches from the first to the last line, also inside of lists", () => {
    const list = nodes.bulletList.create(
      null,
      nodes.listItem.create(null, p("one")),
    );
    expect(textOf(docOf(list, p("two"), p("three")))).toBe("one two three");
    expect(getTextRange(docOf(p("one")))).toEqual({ from: 1, to: 4 });
  });

  it("leaves out blocks without text around it", () => {
    const line = nodes.horizontalRule.create();
    expect(getTextRange(docOf(line, p("one"), line))).toEqual({
      from: 2,
      to: 5,
    });
    expect(getTextRange(docOf(line))).toBeNull();
  });
});
