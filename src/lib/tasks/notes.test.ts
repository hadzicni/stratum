import { describe, expect, it } from "vitest";

import {
  getNotesText,
  MAX_NOTES_LENGTH,
  parseNotes,
  toNotes,
  type Notes,
} from "./notes";

const line = (text: string, marks?: object[]) => ({
  type: "paragraph",
  content: [{ type: "text", text, ...(marks && { marks }) }],
});
const doc = (...content: object[]) => ({ type: "doc", content });
const item = (text: string) => ({ type: "listItem", content: [line(text)] });

describe("parseNotes", () => {
  it("keeps formats, links and lists", () => {
    const notes = doc(
      line("Call", [{ type: "bold" }, { type: "italic" }]),
      { type: "paragraph" },
      { type: "bulletList", content: [item("Milk"), item("Bread")] },
      {
        type: "orderedList",
        attrs: { start: 3 },
        content: [item("Then this")],
      },
      line("the site", [
        { type: "link", attrs: { href: "https://example.com" } },
      ]),
    );
    expect(parseNotes(notes)).toEqual(notes);
    expect(getNotesText(notes as Notes)).toBe(
      "Call\n\nMilk\nBread\nThen this\nthe site",
    );
  });

  it("leaves out what it does not know, and empty lines at the end", () => {
    expect(
      parseNotes(
        doc({ ...line("a"), attrs: { style: "x" } }, line("  "), {
          type: "paragraph",
        }),
      ),
    ).toEqual(doc(line("a")));
    expect(parseNotes(null)).toBeNull();
    expect(parseNotes(doc())).toBeNull();
    expect(parseNotes(doc({ type: "paragraph" }))).toBeNull();
  });

  it.each([
    undefined,
    "text",
    {},
    doc({ type: "heading", content: [] }),
    doc({ type: "bulletList", content: [] }),
    doc({ type: "bulletList", content: [line("a")] }),
    doc({
      type: "orderedList",
      attrs: { start: -1 },
      content: [item("a")],
    }),
    doc({
      type: "bulletList",
      content: [{ type: "listItem", content: [line("a"), line("b")] }],
    }),
    doc(line("")),
    doc(line("a\0b")),
    doc(line("a", [{ type: "underline" }])),
    doc(line("a", [{ type: "link", attrs: { href: "javascript:alert(1)" } }])),
    doc(...Array.from({ length: 501 }, () => line("a"))),
  ])("refuses %j", (value) => {
    expect(parseNotes(value)).toHaveProperty("error");
  });

  it("counts the text and not its formats", () => {
    const text = "🙂".repeat(MAX_NOTES_LENGTH);
    expect(parseNotes(toNotes(text))).toEqual(toNotes(text));
    expect(parseNotes(toNotes(`${text}!`))).toEqual({
      error: "Notes: Use at most 5000 characters.",
    });
  });
});
