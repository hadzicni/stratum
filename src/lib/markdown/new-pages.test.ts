import { describe, expect, it } from "vitest";

import { parseNewPages } from "./new-pages";

const id = (digit: number) =>
  `a0000000-0000-4000-8000-00000000000${digit}` as const;
const page = {
  parentId: null,
  isFolder: false,
  title: "Trip",
  icon: null,
  coverId: null,
  isWide: false,
  isLocked: false,
  content: null,
};
const text = (value: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: value }] }],
});

describe("parseNewPages", () => {
  it("gives each page its place and its words", async () => {
    expect(
      await parseNewPages([
        { ...page, id: id(1), icon: "luggage", coverId: id(9) },
        { ...page, id: id(2), parentId: id(1), content: text("By train") },
        { ...page, id: id(3), title: " Books " },
        { ...page, id: id(4), parentId: id(1) },
      ]),
    ).toMatchObject([
      { id: id(1), position: 0, icon: "luggage", coverId: id(9), text: "" },
      { id: id(2), position: 0, parentId: id(1), text: "By train" },
      { id: id(3), position: 1, title: "Books", coverId: null },
      { id: id(4), position: 1, parentId: id(1) },
    ]);
  });

  it("takes folders", async () => {
    expect(
      await parseNewPages([
        { ...page, id: id(1), isFolder: true },
        { ...page, id: id(2), parentId: id(1) },
      ]),
    ).toMatchObject([{ isFolder: true }, { isFolder: false }]);
  });

  it("takes the notes of days", async () => {
    expect(
      await parseNewPages([
        { ...page, id: id(1), day: "2026-12-24" },
        { ...page, id: id(2), parentId: id(1) },
      ]),
    ).toMatchObject([{ day: "2026-12-24" }, { day: null }]);
  });

  it.each([
    ["nothing", undefined],
    [
      "a folder with text",
      [{ ...page, id: id(1), isFolder: true, content: text("x") }],
    ],
    ["an unknown width", [{ ...page, id: id(1), isWide: "yes" }]],
    [
      "a locked folder",
      [
        {
          ...page,
          id: id(1),
          isFolder: true,
          isLocked: true,
          content: null,
        },
      ],
    ],
    ["an unknown kind", [{ ...page, id: id(1), isFolder: "yes" }]],
    ["an invalid day", [{ ...page, id: id(1), day: "2026-02-30" }]],
    [
      "two notes of a day",
      [1, 2].map((digit) => ({ ...page, id: id(digit), day: "2026-12-24" })),
    ],
    [
      "a folder as the note of a day",
      [{ ...page, id: id(1), isFolder: true, day: "2026-12-24" }],
    ],
    [
      "the note of a day in a page",
      [
        { ...page, id: id(1) },
        { ...page, id: id(2), parentId: id(1), day: "2026-12-24" },
      ],
    ],
    ["no list", { id: id(1) }],
    ["no page", [null]],
    ["an invalid ID", [{ ...page, id: "1" }]],
    ["the same ID twice", Array(2).fill({ ...page, id: id(1) })],
    ["an unknown parent", [{ ...page, id: id(1), parentId: id(2) }]],
    ["a page in itself", [{ ...page, id: id(1), parentId: id(1) }]],
    ["no parent", [{ ...page, id: id(1), parentId: undefined }]],
    ["a long title", [{ ...page, id: id(1), title: "x".repeat(201) }]],
    ["a word as icon", [{ ...page, id: id(1), icon: "x" }]],
    ["no icon", [{ ...page, id: id(1), icon: undefined }]],
    ["a word as cover", [{ ...page, id: id(1), coverId: "x" }]],
    ["an unknown block", [{ ...page, id: id(1), content: { type: "x" } }]],
    ["no content", [{ ...page, id: id(1), content: undefined }]],
    ["too many", Array(2001).fill({ ...page, id: id(1) })],
  ])("refuses %s", async (_, value) => {
    expect(await parseNewPages(value)).toBeNull();
  });
});
