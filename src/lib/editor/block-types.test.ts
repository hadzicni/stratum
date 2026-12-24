import { describe, expect, it } from "vitest";

import { BLOCK_TYPES, findBlockTypes } from "./block-types";

const ids = (query: string) => findBlockTypes(query).map(({ id }) => id);

describe("findBlockTypes", () => {
  it("returns every block without a query", () => {
    expect(findBlockTypes("")).toEqual(BLOCK_TYPES);
  });

  it("finds blocks by name and by keyword, names first", () => {
    expect(ids("head")).toEqual(["heading1", "heading2", "heading3"]);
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
