import { describe, expect, it } from "vitest";

import { CALLOUT_ICON } from "./editor/extensions";
import { pageFromMarkdown } from "./markdown/from-markdown";
import { findPageIcon, PAGE_ICONS, searchPageIcons } from "./page-icons";
import { parseEmoji } from "./page-input";

describe("PAGE_ICONS", () => {
  it("has only icons that can be saved, each once and with a name", () => {
    for (const icon of PAGE_ICONS) {
      expect(parseEmoji(icon.emoji), icon.name).toBe(icon.emoji);
      expect(findPageIcon(icon.emoji), icon.name).toBe(icon);
      expect(icon.words, icon.name).toBe(icon.words.toLowerCase());
    }
    for (const key of ["emoji", "Icon", "name"] as const) {
      expect(new Set(PAGE_ICONS.map((icon) => icon[key])).size).toBe(
        PAGE_ICONS.length,
      );
    }
  });
});

describe("findPageIcon", () => {
  it("shows similar emojis with the same icon", () => {
    expect(findPageIcon("💙")).toBe(findPageIcon("❤️"));
  });

  it("knows no icon for a rare emoji or none", () => {
    expect(findPageIcon("🪬")).toBeUndefined();
    expect(findPageIcon(null)).toBeUndefined();
  });

  it("knows the icons of callouts", () => {
    expect(findPageIcon(CALLOUT_ICON)).toBeDefined();
    for (const alert of ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"]) {
      const { content } = pageFromMarkdown(`> [!${alert}]\n> Text`, "Page");
      const [callout] = content!.content!;
      expect(callout.type).toBe("callout");
      expect(findPageIcon(callout.attrs!.icon), alert).toBeDefined();
    }
  });
});

describe("searchPageIcons", () => {
  it("finds an icon by its name first, then by other words", () => {
    const names = searchPageIcons(" Cake ").map(({ name }) => name);
    expect(names).toEqual(["Cake", "Birthday cake"]);
    expect(searchPageIcons("suitcase").map(({ name }) => name)).toEqual([
      "Luggage",
    ]);
    expect(searchPageIcons("xyz")).toEqual([]);
  });

  it("offers all of them without a word", () => {
    expect(searchPageIcons("")).toHaveLength(PAGE_ICONS.length);
  });
});
