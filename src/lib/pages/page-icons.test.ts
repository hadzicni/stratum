import { describe, expect, it } from "vitest";

import { CALLOUT_ICON } from "@/lib/editor/extensions";
import { fromAlert, toAlert } from "@/lib/markdown/alerts";
import { findPageIcon, PAGE_ICONS, searchPageIcons } from "./page-icons";

describe("PAGE_ICONS", () => {
  it("has each icon once, with an ID that fits the database", () => {
    for (const { id, name, words } of PAGE_ICONS) {
      expect(id, name).toMatch(/^[a-z-]{1,16}$/);
      expect(words, name).toBe(words.toLowerCase());
    }
    for (const key of ["id", "Icon"] as const) {
      expect(new Set(PAGE_ICONS.map((icon) => icon[key])).size).toBe(
        PAGE_ICONS.length,
      );
    }
  });

  it("has a word in Markdown for each icon", () => {
    for (const { id } of PAGE_ICONS) {
      expect(fromAlert(toAlert(id))).toBe(id);
    }
  });
});

describe("findPageIcon", () => {
  it("knows the icon of a new callout, and nothing else", () => {
    expect(findPageIcon(CALLOUT_ICON)?.name).toBe("Idea");
    for (const value of ["", "x", "💡", "constructor", null, undefined, 1]) {
      expect(findPageIcon(value)).toBeUndefined();
    }
  });
});

describe("searchPageIcons", () => {
  const search = (query: string) =>
    searchPageIcons(query).map(({ name }) => name);

  it("finds an icon by its name first, then by other words", () => {
    expect(search(" Cake ")).toEqual(["Cake", "Birthday cake"]);
    expect(search("suitcase")).toEqual(["Luggage"]);
    expect(search("mountain")).toEqual([
      "Mountain",
      "Snowy mountain",
      "Volcano",
    ]);
    expect(search("xyz")).toEqual([]);
  });

  it("offers all of them without a word", () => {
    expect(search("")).toHaveLength(PAGE_ICONS.length);
  });
});
