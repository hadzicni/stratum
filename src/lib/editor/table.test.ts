import { Editor, type JSONContent } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { BLOCK_TYPES } from "@/lib/editor/blocks/block-types";
import { parsePageContent } from "@/lib/editor/content";
import { contentExtensions } from "@/lib/editor/extensions";
import {
  alignColumn,
  deleteFromTable,
  getColumnWidths,
  getTablePlace,
  insertInTable,
  isInTable,
  moveInTable,
  setColumnWidths,
  toCellText,
  toggleTableHeader,
  type TableChange,
} from "@/lib/editor/table";

const p = (text = ""): JSONContent => ({
  type: "paragraph",
  ...(text && { content: [{ type: "text", text }] }),
});

/** A table from lines such as "a b". The first one is the header. */
const table = (...rows: string[]): JSONContent => ({
  type: "table",
  content: rows.map((row, index) => ({
    type: "tableRow",
    content: row.split(" ").map((text) => ({
      type: index === 0 ? "tableHeader" : "tableCell",
      content: [p(text)],
    })),
  })),
});

/** An editor with the cursor behind the first letter of a text. */
function edit(content: JSONContent[], text: string) {
  const editor = new Editor({
    element: null,
    extensions: contentExtensions,
    content: { type: "doc", content },
  });
  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text === text) {
      editor.view.dispatch(
        editor.state.tr.setSelection(
          TextSelection.create(editor.state.doc, pos + 1),
        ),
      );
    }
  });
  return editor;
}

const getPlace = ({ state }: Editor) => getTablePlace(state.selection.$from)!;

/** Writes the table as text, with "|" for the cursor and "*" for headers. */
function show(editor: Editor) {
  const { doc, selection } = editor.state;
  doc.check();
  const rows: string[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "tableRow") {
      const cells: string[] = [];
      node.forEach((cell, offset) => {
        const start = pos + 1 + offset;
        const cursor = selection.from - start - 2;
        const text = cell.textContent || "_";
        cells.push(
          (cell.type.name === "tableHeader" ? "*" : "") +
            (cursor >= 0 && selection.from < start + cell.nodeSize
              ? `${text.slice(0, cursor)}|${text.slice(cursor)}`
              : text),
        );
      });
      rows.push(cells.join(" "));
      return false;
    }
  });
  return rows;
}

function apply(editor: Editor, change: TableChange | null) {
  editor.view.dispatch(change!.tr);
  return show(editor);
}

const small = () => edit([p("before"), table("a b", "cd e", "f g")], "cd");

describe("insertInTable", () => {
  it("adds a row and puts the cursor into it", () => {
    const editor = small();
    const change = insertInTable(editor.state, getPlace(editor), "row", 2);
    expect(change!.origins[2]).toEqual([null, null]);
    expect(change!.origins[3][1]).toEqual({ row: 2, column: 1 });
    expect(apply(editor, change)).toEqual(["*a *b", "cd e", "|_ _", "f g"]);
  });

  it("adds a column with a header", () => {
    const editor = small();
    expect(
      apply(editor, insertInTable(editor.state, getPlace(editor), "column", 0)),
    ).toEqual(["*_ *a *b", "|_ cd e", "_ f g"]);
  });

  it("makes a row above the header the new header", () => {
    const editor = small();
    expect(
      apply(editor, insertInTable(editor.state, getPlace(editor), "row", 0)),
    ).toEqual(["*|_ *_", "a b", "cd e", "f g"]);
  });
});

describe("moveInTable", () => {
  it("moves a row with the cursor", () => {
    const editor = small();
    expect(
      apply(editor, moveInTable(editor.state, getPlace(editor), "row", 2)),
    ).toEqual(["*a *b", "f g", "c|d e"]);
  });

  it("keeps the header the first row", () => {
    const editor = small();
    expect(
      apply(editor, moveInTable(editor.state, getPlace(editor), "row", 0)),
    ).toEqual(["*c|d *e", "a b", "f g"]);
  });

  it("moves a column", () => {
    const editor = small();
    expect(
      apply(editor, moveInTable(editor.state, getPlace(editor), "column", 1)),
    ).toEqual(["*b *a", "e c|d", "g f"]);
  });

  it("does not move past the ends", () => {
    const { state } = small();
    const place = { pos: 8, row: 1, column: 0 };
    expect(moveInTable(state, place, "row", 3)).toBeNull();
    expect(moveInTable(state, place, "column", -1)).toBeNull();
    expect(moveInTable(state, { ...place, pos: 0 }, "row", 0)).toBeNull();
  });
});

describe("deleteFromTable", () => {
  it("deletes a row or a column", () => {
    const editor = small();
    expect(
      apply(editor, deleteFromTable(editor.state, getPlace(editor), "row")),
    ).toEqual(["*a *b", "|f g"]);
    expect(
      apply(editor, deleteFromTable(editor.state, getPlace(editor), "column")),
    ).toEqual(["*b", "|g"]);
  });

  it("deletes the table with its last column", () => {
    const editor = edit([p("before"), table("ab", "c")], "ab");
    apply(editor, deleteFromTable(editor.state, getPlace(editor), "column"));
    expect(editor.getJSON().content).toEqual([p("before"), p()]);
  });
});

describe("toggleTableHeader", () => {
  it("turns the header into a row and back", () => {
    const editor = small();
    const toggle = () =>
      apply(editor, toggleTableHeader(editor.state, getPlace(editor)));
    expect(toggle()).toEqual(["a b", "c|d e", "f g"]);
    expect(toggle()).toEqual(["*a *b", "c|d e", "f g"]);
  });
});

describe("columns", () => {
  const getWidths = (editor: Editor) =>
    getColumnWidths(editor.state.doc.nodeAt(getPlace(editor).pos)!);
  const getAlignments = (editor: Editor) => {
    const rows: unknown[][] = [];
    editor.state.doc.descendants((node) => {
      if (node.type.name === "tableRow") {
        rows.push(node.children.map(({ attrs }) => attrs.align));
      }
    });
    return rows;
  };
  const withWidths = () => {
    const editor = small();
    const { pos } = getPlace(editor);
    editor.view.dispatch(setColumnWidths(editor.state, pos, [100.4, 5000]));
    return editor;
  };

  it("have a width once one of them was changed", () => {
    expect(getWidths(small())).toBeNull();
    const editor = withWidths();
    expect(getWidths(editor)).toEqual([100, 1200]);
    expect(show(editor)).toEqual(["*a *b", "c|d e", "f g"]);
    editor.view.dispatch(
      setColumnWidths(editor.state, getPlace(editor).pos, null),
    );
    expect(getWidths(editor)).toBeNull();
  });

  it("keep their widths when others are added, moved or deleted", () => {
    const editor = withWidths();
    apply(editor, insertInTable(editor.state, getPlace(editor), "column", 1));
    expect(getWidths(editor)).toEqual([100, 160, 1200]);
    apply(editor, moveInTable(editor.state, getPlace(editor), "column", 2));
    expect(getWidths(editor)).toEqual([100, 1200, 160]);
    apply(editor, deleteFromTable(editor.state, getPlace(editor), "column"));
    expect(getWidths(editor)).toEqual([100, 1200]);
    apply(editor, insertInTable(editor.state, getPlace(editor), "row", 0));
    expect(getWidths(editor)).toEqual([100, 1200]);
  });

  it("have their text on one side, also in new rows and the header", () => {
    const editor = small();
    const place = { ...getPlace(editor), column: 1 };
    editor.view.dispatch(alignColumn(editor.state, place, "right"));
    expect(show(editor)).toEqual(["*a *b", "c|d e", "f g"]);
    apply(editor, insertInTable(editor.state, getPlace(editor), "row", 0));
    apply(editor, insertInTable(editor.state, getPlace(editor), "column", 0));
    expect(getAlignments(editor)).toEqual(
      Array.from({ length: 4 }, () => [null, null, "right"]),
    );
  });

  it("only have what the server takes", () => {
    const check = (widths: unknown, align: unknown) =>
      parsePageContent(
        JSON.stringify({
          type: "doc",
          content: [
            {
              type: "table",
              attrs: { widths },
              content: [
                {
                  type: "tableRow",
                  content: [
                    { type: "tableCell", attrs: { align }, content: [p()] },
                  ],
                },
              ],
            },
          ],
        }),
      );
    expect(check([64, 1200], "center")).not.toHaveProperty("error");
    expect(check(null, null)).not.toHaveProperty("error");
    for (const widths of [[63], [100.5], ["100"], "100", {}]) {
      expect(check(widths, null)).toHaveProperty("error");
    }
    expect(check(null, "left; color: red")).toHaveProperty("error");
  });
});

describe("the block", () => {
  it("starts with three rows and columns, and can be saved", () => {
    const editor = edit([p("x")], "x");
    editor.commands.setTextSelection({ from: 1, to: 2 });
    BLOCK_TYPES.find(({ id }) => id === "table")!
      .apply(editor.chain().deleteSelection())
      .run();
    expect(show(editor)).toEqual(["*|_ *_ *_", "_ _ _", "_ _ _"]);
    expect(isInTable(editor.state.selection.$from)).toBe(true);
    expect(
      parsePageContent(JSON.stringify(editor.getJSON())),
    ).not.toHaveProperty("error");
  });

  it("gives the search the words of its cells", () => {
    const content = { type: "doc", content: [table("a b", "c d")] };
    expect(parsePageContent(JSON.stringify(content))).toMatchObject({
      text: expect.stringMatching(/^\s*a\s+b\s+c\s+d\s*$/),
    });
  });

  it("does not have joined cells or other blocks in them", () => {
    const withCell = (cell: JSONContent) =>
      parsePageContent(
        JSON.stringify({
          type: "doc",
          content: [
            {
              type: "table",
              content: [{ type: "tableRow", content: [cell] }],
            },
          ],
        }),
      );
    const type = "tableCell";
    expect(withCell({ type, content: [p("a")] })).not.toHaveProperty("error");
    expect(
      withCell({ type, attrs: { colspan: 1000 }, content: [p()] }),
    ).toHaveProperty("error");
    expect(
      withCell({ type, content: [{ type: "horizontalRule" }] }),
    ).toHaveProperty("error");
  });
});

describe("toCellText", () => {
  const paste = (...content: JSONContent[]) => {
    const editor = edit([table("a b"), ...content], "a");
    const { doc } = editor.state;
    return toCellText(doc.slice(doc.child(0).nodeSize, doc.content.size));
  };
  const list: JSONContent = {
    type: "bulletList",
    content: ["one", "two"].map((text) => ({
      type: "listItem",
      content: [p(text)],
    })),
  };

  it("turns blocks into lines", () => {
    const text = paste(
      { type: "heading", attrs: { level: 2 }, content: p("Title").content },
      list,
      { type: "codeBlock", content: p("x = 1\ny = 2").content },
      p("end"),
    );
    expect(text?.content.toJSON()).toEqual(
      ["Title", "one", "two", "x = 1", "y = 2", "end"].map((line) =>
        expect.objectContaining(p(line)),
      ),
    );
  });

  it("leaves text and the cells of a table as they are", () => {
    expect(paste(p("one"), p("two"))).toBeNull();
    expect(paste(table("c d"))).toBeNull();
  });

  it("has nothing for blocks without text", () => {
    expect(paste({ type: "horizontalRule" })?.size).toBe(0);
  });
});
