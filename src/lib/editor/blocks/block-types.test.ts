import { Editor, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { BLOCK_TYPES, findBlockTypes } from "@/lib/editor/blocks/block-types";
import { contentExtensions } from "@/lib/editor/extensions";

const ids = (query: string) => findBlockTypes(query).map(({ id }) => id);

describe("findBlockTypes", () => {
  it("returns every block without a query", () => {
    expect(findBlockTypes("")).toEqual(BLOCK_TYPES);
  });

  it("finds blocks by name and by keyword, names first", () => {
    expect(ids("head")).toEqual([
      "heading1",
      "heading2",
      "heading3",
      "contents",
    ]);
    expect(ids("heading 2")).toEqual(["heading2"]);
    expect(ids("TODO")).toEqual(["task", "checklist"]);
    expect(ids("li")).toEqual([
      "bulletList",
      "orderedList",
      "pageLink",
      "divider",
    ]);
    expect(ids("xyz")).toEqual([]);
  });
});

describe("BLOCK_TYPES", () => {
  it("keeps the blocks of a group together", () => {
    const groups = BLOCK_TYPES.map(({ group }) => group);
    const starts = groups.filter((group, index) => group !== groups[index - 1]);
    expect(starts).toEqual([...new Set(groups)]);
  });
});

describe("turning a block into another", () => {
  const p = (text: string): JSONContent => ({
    type: "paragraph",
    content: [{ type: "text", text }],
  });

  /** Turns "X" into a block and returns the page in short. */
  function turn(id: string, ...content: JSONContent[]) {
    const editor = new Editor({
      element: null,
      extensions: contentExtensions,
      content: { type: "doc", content },
    });
    editor.state.doc.descendants((node, pos) => {
      if (node.text === "X") {
        editor.commands.setTextSelection(pos + 1);
      }
    });
    const type = BLOCK_TYPES.find((type) => type.id === id)!;
    type.apply(editor.chain()).run();
    editor.state.doc.check();
    return editor.state.doc
      .toString()
      .slice(4, -1)
      .replaceAll("paragraph", "p")
      .replaceAll('"', "");
  }

  it.each([
    ["heading1", "heading(X)"],
    ["quote", "blockquote(p(X))"],
    ["bulletList", "bulletList(listItem(p(X)))"],
    ["checklist", "taskList(taskItem(p(X)))"],
    ["callout", "callout(p(X))"],
    ["code", "codeBlock(X)"],
    ["task", "task"],
    ["toggle", "toggle(p(X), p)"],
  ])("leaves the box around it alone (%s)", (id, block) => {
    expect(turn(id, p("a"), p("X"), p("b"))).toBe(`p(a), ${block}, p(b)`);
    for (const type of ["toggle", "callout"]) {
      expect(turn(id, { type, content: [p("a"), p("X"), p("b")] })).toBe(
        `${type}(p(a), ${block}, p(b))`,
      );
    }
  });

  it("opens a toggle whose title becomes something else", () => {
    const toggle = { type: "toggle", content: [p("X"), p("b")] };
    expect(turn("heading2", toggle)).toBe("toggle(heading(X), p(b))");
    expect(turn("text", toggle)).toBe("toggle(p(X), p(b))");
    expect(turn("toggle", toggle)).toBe("p(X), p(b)");
    expect(turn("quote", toggle)).toBe("blockquote(p(X)), p(b)");
    expect(turn("bulletList", toggle)).toBe("bulletList(listItem(p(X))), p(b)");
    expect(turn("code", toggle)).toBe("codeBlock(X), p(b)");
    expect(turn("task", toggle)).toBe("task, p(b)");
  });

  it("takes a block out of a list first", () => {
    const list = {
      type: "bulletList",
      content: [{ type: "listItem", content: [p("X")] }],
    };
    expect(turn("heading1", list)).toBe("heading(X)");
    expect(turn("toggle", list)).toBe("toggle(p(X), p)");
  });
});
