import { Editor, type JSONContent } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "./extensions";
import { moveIntoToggle, pressEnter, reveal, setOpen } from "./toggle";

const p = (text = ""): JSONContent => ({
  type: "paragraph",
  ...(text && { content: [{ type: "text", text }] }),
});
const toggle = (open: boolean, ...content: JSONContent[]): JSONContent => ({
  type: "toggle",
  attrs: { open },
  content,
});

/** An editor with the cursor in the line with a text, at an offset. */
function edit(content: JSONContent[], line: string, offset = 0) {
  const editor = new Editor({
    element: null,
    extensions: contentExtensions,
    content: { type: "doc", content },
  });
  let start = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.isTextblock && node.textContent === line) {
      start = pos + 1;
    }
  });
  editor.view.dispatch(
    editor.state.tr.setSelection(
      TextSelection.create(editor.state.doc, start + offset),
    ),
  );
  return editor;
}

/** Writes a document as text, such as "a >(title | inside)". */
const print = (node: JSONContent): string => {
  const parts = (node.content ?? []).map(print);
  if (node.type === "toggle") {
    return `${node.attrs!.open ? "v" : ">"}(${parts.join(" | ")})`;
  }
  return node.type === "text" ? node.text! : parts.join(" ") || "_";
};
const show = (editor: Editor) => {
  editor.state.doc.check();
  return editor.getJSON().content.map(print).join(" ");
};
const getLine = ({ state }: Editor) => state.selection.$from.parent.textContent;
describe("setToggle and unsetToggle", () => {
  it("folds under the current line, with somewhere to write", () => {
    const editor = edit([p("a"), p("b")], "a", 1);
    editor.commands.setToggle();
    expect(show(editor)).toBe("v(a | _) b");
    expect(getLine(editor)).toBe("a");
    editor.commands.unsetToggle();
    expect(show(editor)).toBe("a b");
    expect(getLine(editor)).toBe("a");
  });

  it("takes the other selected blocks along", () => {
    const editor = edit([p("a"), p("b"), p("c")], "a");
    editor.commands.setTextSelection({ from: 1, to: 5 });
    editor.commands.setToggle();
    expect(show(editor)).toBe("v(a | b) c");
    editor.commands.unsetToggle();
    expect(show(editor)).toBe("a b c");
  });
});

describe("setOpen", () => {
  it("moves the cursor out of what it hides", () => {
    const editor = edit([toggle(true, p("title"), p("in"))], "in", 1);
    editor.view.dispatch(setOpen(editor.state.tr, 0, false));
    expect(show(editor)).toBe(">(title | in)");
    expect(getLine(editor)).toBe("title");
  });

  it("makes room in an empty one", () => {
    const editor = edit([toggle(false, p("title"))], "title");
    editor.view.dispatch(setOpen(editor.state.tr, 0, true));
    expect(show(editor)).toBe("v(title | _)");
  });
});

describe("reveal", () => {
  it("unfolds every toggle around the cursor", () => {
    const inner = toggle(false, p("inner"), p("deep"));
    const editor = edit([toggle(false, p("title"), inner)], "deep");
    editor.view.dispatch(reveal(editor.state)!);
    expect(show(editor)).toBe("v(title | v(inner | deep))");
    expect(reveal(editor.state)).toBeNull();
  });

  it("leaves it folded with the cursor in the title", () => {
    const editor = edit([toggle(false, p("title"), p("in"))], "title");
    expect(reveal(editor.state)).toBeNull();
  });
});

describe("moveIntoToggle", () => {
  it("moves a line into the open toggle before it and out again", () => {
    const editor = edit([toggle(true, p("title")), p("next")], "next", 2);
    editor.view.dispatch(moveIntoToggle(editor.state, "in")!);
    expect(show(editor)).toBe("v(title | next)");
    expect(editor.state.selection.$from.parentOffset).toBe(2);
    editor.view.dispatch(moveIntoToggle(editor.state, "out")!);
    expect(show(editor)).toBe("v(title) next");
  });

  it("does nothing for the title or after a folded toggle", () => {
    const editor = edit([toggle(false, p("title")), p("next")], "next");
    expect(moveIntoToggle(editor.state, "in")).toBeNull();
    editor.commands.setTextSelection(2);
    expect(moveIntoToggle(editor.state, "out")).toBeNull();
  });
});

describe("pressEnter", () => {
  it("goes on inside of an open toggle and leaves it at the end", () => {
    const editor = edit([toggle(true, p("title"), p())], "title", 5);
    editor.commands.command(pressEnter);
    expect(show(editor)).toBe("v(title | _)");
    expect(getLine(editor)).toBe("");
    editor.commands.command(pressEnter);
    expect(show(editor)).toBe("v(title) _");
  });

  it("starts the next toggle after a folded one", () => {
    const editor = edit([toggle(false, p("one two"), p("in"))], "one two", 3);
    editor.commands.command(pressEnter);
    expect(show(editor)).toBe(">(one | in) v( two | _)");
    expect(getLine(editor)).toBe(" two");
  });

  it("turns a toggle without a title back into text", () => {
    const empty = edit([toggle(true, p(), p())], "");
    empty.commands.setTextSelection(2);
    empty.commands.command(pressEnter);
    expect(show(empty)).toBe("_");
  });
});
