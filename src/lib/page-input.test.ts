import { describe, expect, it } from "vitest";

import {
  MAX_PAGE_TITLE_LENGTH,
  parseEmoji,
  parsePageTitle,
} from "./page-input";

describe("parsePageTitle", () => {
  it("trims and keeps the title on one line", () => {
    expect(parsePageTitle(" Trip\n to  Rome ")).toEqual({
      text: "Trip to Rome",
    });
  });

  it("allows an empty title", () => {
    expect(parsePageTitle("  ")).toEqual({ text: "" });
  });

  it("rejects long titles and null bytes", () => {
    expect(
      parsePageTitle("a".repeat(MAX_PAGE_TITLE_LENGTH + 1)),
    ).toHaveProperty("error");
    expect(parsePageTitle("a\0")).toHaveProperty("error");
  });
});

describe("parseEmoji", () => {
  it.each(["🪨", "👩🏽‍🌾", "🇨🇭", "❤️", "1️⃣"])("accepts %s", (emoji) => {
    expect(parseEmoji(emoji)).toBe(emoji);
  });

  it("adds a missing variation selector", () => {
    expect(parseEmoji("\u2764")).toBe("\u2764\uFE0F");
  });

  it.each(["", "a", "🪨🪨", "🪨 a", "<b>", null, 1, "🪨".repeat(100)])(
    "rejects %j",
    (value) => {
      expect(parseEmoji(value)).toBeNull();
    },
  );
});
