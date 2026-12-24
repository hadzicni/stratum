import { expect, it } from "vitest";

import { PAGE_EMOJI } from "./emoji";
import { parseEmoji } from "./page-input";

it("offers only emoji that can be saved, each once and with a name", () => {
  for (const { emoji, name } of PAGE_EMOJI) {
    expect(parseEmoji(emoji), emoji).toBe(emoji);
    expect(name, emoji).not.toBe("");
  }
  expect(new Set(PAGE_EMOJI.map(({ emoji }) => emoji)).size).toBe(
    PAGE_EMOJI.length,
  );
});
