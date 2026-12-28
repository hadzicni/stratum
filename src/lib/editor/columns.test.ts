import { Editor, type JSONContent } from "@tiptap/core";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { BLOCK_TYPES } from "@/lib/editor/blocks/block-types";
import {
  addColumn,
  deleteEmptyColumn,
  getColumnsPlace,
  removeColumns,
} from "@/lib/editor/columns";
import { parsePageContent } from "@/lib/editor/content";
import { contentExtensions } from "@/lib/editor/extensions";

const p = (text = ""): JSONContent => ({
  type: "paragraph",
  ...(text && { content: [{ type: "text", text }] }),
});
const columns = (...texts: string[][]): JSONContent => ({
  type: "columns",
  content: texts.map((lines) => ({ type: "column", content: lines.map(p) })),
});

/** An editor with the cursor at the end of a text, or in the first empty line. */
function edit(content: JSONContent[], text: string) {
  const editor = new Editor({
    element: null,
    extensions: contentExtensions,
    content: { type: "doc", content },
  });
  let place: number | undefined;
  editor.state.doc.descendants((node, pos) => {
    if (node.isTextblock && node.textContent === text) {
      place ??= pos + 1 + node.content.size;
    }
  });
  editor.view.dispatch(
    editor.state.tr.setSelection(
      TextSelection.create(editor.state.doc, place!),
    ),
  );
  return editor;
}

/** Writes the page as text, with "|" for the cursor. */
function show({ state: { doc, selection } }: Pick<Editor, "state">) {
  doc.check();
  const lines: string[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "columns" || node.type.name === "column") {
      lines.push(node.type.name === "columns" ? "=" : "-");
    } else if (node.isTextblock) {
      const at = selection.from - pos - 1;
      const text = node.textContent;
      lines.push(
        at >= 0 && at <= text.length
          ? `${text.slice(0, at)}|${text.slice(at)}`
          : text,
      );
    }
  });
  return lines.join(" ");
}

const getPlace = ({ state }: Editor) => getColumnsPlace(state.selection.$from)!;
const choose = (editor: Editor, id: string) =>
  BLOCK_TYPES.find((type) => type.id === id)!
    .apply(editor.chain())
    .run();

describe("columns", () => {
  it("start with the current line", () => {
    const editor = edit([p("a"), p("b")], "a");
    choose(editor, "columns3");
    expect(show(editor)).toBe("= - a| -  -  b");
    expect(
      parsePageContent(JSON.stringify(editor.getJSON())),
    ).not.toHaveProperty("error");
  });

  it("come below what cannot have any", () => {
    const callout = { type: "callout", content: [p("a")] };
    const editor = edit([callout, p("b")], "a");
    choose(editor, "columns2");
    expect(show(editor)).toBe("a = - | -  b");

    const inside = edit([columns(["a"], ["b"])], "a");
    choose(inside, "columns2");
    expect(show(inside).startsWith("= - a - b = - | - ")).toBe(true);
  });

  it("can be up to four", () => {
    const editor = edit([columns(["a"], ["b"], ["c"])], "b");
    editor.view.dispatch(addColumn(editor.state, getPlace(editor))!);
    expect(show(editor)).toMatch(/^= - a - b - c - \|/);
    expect(addColumn(editor.state, getPlace(editor))).toBeNull();
  });

  it("can be put below each other, without the empty ones", () => {
    const editor = edit([columns(["a", "b"], [""], ["c"]), p("d")], "c");
    editor.view.dispatch(removeColumns(editor.state, getPlace(editor)));
    expect(show(editor)).toBe("a b c| d");
  });

  it("lose an empty one with Backspace, and end with the last but one", () => {
    const editor = edit([columns(["a"], ["b"], [""]), p("d")], "");
    editor.view.dispatch(deleteEmptyColumn(editor.state)!);
    expect(show(editor)).toBe("= - a - b| d");
    expect(deleteEmptyColumn(editor.state)).toBeNull();

    const two = edit([columns(["a"], [""]), p("d")], "");
    const { doc, selection } = two.state;
    const state = EditorState.create({
      doc,
      selection,
      // An editor without an element leaves them out.
      plugins: two.extensionManager.plugins,
    });
    expect(show({ state: state.apply(deleteEmptyColumn(state)!) })).toBe(
      "a| d",
    );
  });

  it("are only in the page itself", () => {
    const parse = (...content: JSONContent[]) =>
      parsePageContent(JSON.stringify({ type: "doc", content }));
    expect(parse(columns(["a"], ["b"]))).toMatchObject({ text: "a\nb" });
    expect(
      parse({ type: "blockquote", content: [columns(["a"], ["b"])] }),
    ).toHaveProperty("error");
    expect(parse(columns(["1"], ["2"], ["3"], ["4"], ["5"]))).toHaveProperty(
      "error",
    );
  });
});
