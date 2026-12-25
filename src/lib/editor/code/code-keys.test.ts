import { getSchema } from "@tiptap/core";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { breakCode, indentCode } from "@/lib/editor/code/code-keys";
import { contentExtensions } from "@/lib/editor/extensions";

const schema = getSchema(contentExtensions);

/** Code with the selection between two "|", or the cursor at a single one. */
function stateOf(text: string, type = "codeBlock") {
  const [before, inside = "", after] = text.split("|");
  const start = before.length + 1;
  const isRange = after !== undefined;
  const code = text.replaceAll("|", "");
  const doc = schema.nodes.doc.create(
    null,
    schema.nodes[type].create(null, schema.text(code)),
  );
  return EditorState.create({
    doc,
    selection: TextSelection.create(
      doc,
      start,
      isRange ? start + inside.length : start,
    ),
  });
}

const indent = (text: string, direction: "in" | "out") =>
  indentCode(stateOf(text), direction)?.doc.textContent;

describe("indentCode", () => {
  it("adds spaces at the cursor", () => {
    expect(indent("a|b", "in")).toBe("a  b");
  });

  it("moves all selected lines", () => {
    expect(indent("a\nb|b\n\nc|c\nd", "in")).toBe("a\n  bb\n\n  cc\nd");
    expect(indent("  a|\n b\n\tc\nd|", "out")).toBe("a\nb\nc\nd");
  });

  it("leaves a line out that the selection only reaches", () => {
    expect(indent("|a\n|b", "in")).toBe("  a\nb");
  });

  it("moves the line of the cursor back", () => {
    expect(indent("a\n    b|", "out")).toBe("a\n  b");
    expect(indent("a|", "out")).toBe("a");
  });

  it("does nothing in text", () => {
    expect(indentCode(stateOf("a|", "paragraph"), "in")).toBeNull();
  });
});

describe("breakCode", () => {
  const press = (text: string) => breakCode(stateOf(text))?.doc.textContent;

  it("keeps the indentation", () => {
    expect(press("a\n  b|c")).toBe("a\n  b\n  c");
  });

  it("empties a line without text", () => {
    expect(press("  a\n  |")).toBe("  a\n\n");
  });

  it("leaves other lines to the editor", () => {
    expect(press("a|")).toBeUndefined();
  });
});
