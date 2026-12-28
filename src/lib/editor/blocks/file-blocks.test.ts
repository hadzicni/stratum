import type { JSONContent } from "@tiptap/core";
import { expect, it } from "vitest";

import { findBlockPlace } from "@/lib/editor/blocks/file-blocks";
import { parsePageContent, schema } from "@/lib/editor/content";

const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
const image = {
  type: "image",
  attrs: {
    id,
    alt: "A cat",
    caption: "Asleep",
    width: 50,
    naturalWidth: 800,
    naturalHeight: 600,
  },
};
const file = { type: "file", attrs: { id, name: "Lease.pdf", size: 1200 } };
const line = (text = ""): JSONContent => ({
  type: "paragraph",
  ...(text && { content: [{ type: "text", text }] }),
});

const parse = (...content: JSONContent[]) =>
  parsePageContent(JSON.stringify({ type: "doc", content }));

it("takes images and files, which the search finds by their words", () => {
  const result = parse(line("Before"), image, file, line("After"));
  expect(result).toEqual({
    content: {
      type: "doc",
      content: [line("Before"), image, file, line("After")],
    },
    text: "Before\nA cat\nAsleep\nLease.pdf\nAfter",
  });
});

it("refuses attributes that make no sense", () => {
  const invalid: JSONContent[] = [
    ...[
      { id: null },
      { id: "../picture" },
      { alt: null },
      { alt: "a".repeat(501) },
      { width: 60 },
      { width: "50" },
      { naturalWidth: null },
      { naturalWidth: 0 },
      { naturalHeight: 1.5 },
      { naturalHeight: 1e9 },
    ].map((attrs) => ({ ...image, attrs: { ...image.attrs, ...attrs } })),
    ...[
      { id: "x" },
      { name: "" },
      { name: "a".repeat(201) },
      { size: 0 },
      { size: 10_000_001 },
      { size: "1" },
    ].map((attrs) => ({ ...file, attrs: { ...file.attrs, ...attrs } })),
  ];
  for (const block of invalid) {
    expect(parse(block)).toEqual({ error: "Invalid page content." });
  }
});

/** Puts a file at the "|", which is a position or the cursor in a line. */
function place(...content: JSONContent[]): string {
  const doc = schema.nodeFromJSON({ type: "doc", content });
  let pos = 0;
  doc.descendants((node, at) => {
    const index = node.text?.indexOf("|") ?? -1;
    if (index >= 0) {
      pos = at + index;
    } else if (node.type.name === "paragraph" && node.childCount === 0) {
      pos = at + 1;
    }
  });
  const at = findBlockPlace(doc, pos, schema.nodes.file);
  const print = (node: typeof doc, start: number): string => {
    const parts: string[] = [];
    node.forEach((child, offset) => {
      const from = start + offset;
      if (from === at) {
        parts.push("FILE");
      }
      parts.push(
        child.isTextblock || child.isAtom
          ? child.textContent || "_"
          : `${child.type.name}(${print(child, from + 1)})`,
      );
    });
    if (start + node.content.size === at) {
      parts.push("FILE");
    }
    return parts.join(" ");
  };
  return print(doc, 0);
}

it("puts a block after a line, and before an empty one", () => {
  expect(place(line("a"), line("b|c"), line("d"))).toBe("a b|c FILE d");
  expect(place(line("a"), line())).toBe("a FILE _");
  expect(place(line("a|"))).toBe("a| FILE");
});

it("puts a block next to what it cannot be in", () => {
  const cell = (text: string) => ({
    type: "tableCell",
    attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null },
    content: [line(text)],
  });
  const table = {
    type: "table",
    content: [{ type: "tableRow", content: [cell("a|"), cell("b")] }],
  };
  expect(place(table, line("c"))).toBe(
    "table(tableRow(tableCell(a|) tableCell(b))) FILE c",
  );
  expect(
    place({ type: "codeBlock", content: [{ type: "text", text: "a|b" }] }),
  ).toBe("a|b FILE");
  const item = (...content: JSONContent[]) => ({ type: "listItem", content });
  expect(
    place({ type: "bulletList", content: [item(line("a|")), item(line("b"))] }),
  ).toBe("bulletList(listItem(a| FILE) listItem(b))");
  // An item starts with a line.
  expect(place({ type: "bulletList", content: [item(line())] })).toBe(
    "bulletList(listItem(_ FILE))",
  );
});

it("hides no block in a closed toggle", () => {
  const toggle = (open: boolean) => ({
    type: "toggle",
    attrs: { open },
    content: [line("a|"), line("b")],
  });
  expect(place(toggle(true))).toBe("toggle(a| FILE b)");
  expect(place(toggle(false))).toBe("toggle(a| b) FILE");
});
