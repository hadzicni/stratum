import { getSchema } from "@tiptap/core";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "@/lib/editor/extensions";
import { replaceContent } from "@/lib/editor/replace-content";

const schema = getSchema(contentExtensions);

const page = (...lines: string[]) => ({
  type: "doc",
  content: lines.map((text) => ({
    type: "paragraph",
    ...(text && { content: [{ type: "text", text }] }),
  })),
});

const open = (...lines: string[]) =>
  EditorState.create({ doc: schema.nodeFromJSON(page(...lines)) });

describe("replaceContent", () => {
  it.each([
    [["one"], ["one", "two"]],
    [["one", "two"], ["two"]],
    [["aa"], ["aaaa"]],
    [["aaaa"], ["aa"]],
    [["same", "same", "same"], ["same"]],
    [["same"], ["same", "same", "same"]],
    [[""], ["text", ""]],
  ])("turns %j into %j", (before, after) => {
    const tr = replaceContent(open(...before), page(...after));
    expect(tr?.doc.toJSON()).toEqual(page(...after));
  });

  it("changes cells of a table only where they are", () => {
    const table = (...rows: string[][]) => ({
      type: "doc",
      content: [
        {
          type: "table",
          attrs: { widths: null },
          content: rows.map((cells) => ({
            type: "tableRow",
            content: cells.map((text) => ({
              type: "tableCell",
              attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null },
              content: page(text).content,
            })),
          })),
        },
      ],
    });
    const state = EditorState.create({
      doc: schema.nodeFromJSON(table(["milk", "1"], ["eggs", "2"])),
    });
    for (const next of [
      table(["milks", "12"], ["eggs", "2"]),
      table(["milk", "1"], ["bread", "3"], ["eggs", "2"]),
      table(["", ""], ["eggs", "2"]),
    ]) {
      expect(replaceContent(state, next)?.doc.toJSON()).toEqual(next);
    }
  });

  it("changes nothing if the content is the same", () => {
    expect(replaceContent(open("one"), page("one"))).toBeNull();
    expect(replaceContent(open(""), null)).toBeNull();
  });

  it("empties the page without content", () => {
    expect(replaceContent(open("one"), null)?.doc.toJSON()).toEqual(page(""));
  });

  it("keeps the cursor in its text", () => {
    const state = open("one", "two");
    const cursor = TextSelection.create(state.doc, 8);
    const tr = replaceContent(
      state.apply(state.tr.setSelection(cursor)),
      page("one is longer", "two"),
    );
    expect(tr?.selection.$from.parent.textContent).toBe("two");
    expect(tr?.selection.$from.parentOffset).toBe(2);
  });

  it("cannot be undone and is not saved again", () => {
    const tr = replaceContent(open("one"), page("two"));
    expect(tr?.getMeta("addToHistory")).toBe(false);
    expect(tr?.getMeta("preventUpdate")).toBe(true);
  });
});
