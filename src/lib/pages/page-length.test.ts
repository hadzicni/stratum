import { describe, expect, it } from "vitest";
import type { JSONContent } from "@tiptap/core";

import { schema } from "@/lib/editor/content";

import { countWords, describeLength } from "./page-length";

const t = (text: string, ...marks: string[]): JSONContent => ({
  type: "text",
  text,
  marks: marks.map((type) => ({ type })),
});
const count = (...content: JSONContent[]) =>
  countWords(
    schema.nodeFromJSON({
      type: "doc",
      content: [{ type: "paragraph", content }, { type: "paragraph" }],
    }),
  );

describe("countWords", () => {
  it("counts words, but no signs", () => {
    expect(count(t("It's 1,250 well-known – words, isn’t it? 🙂"))).toBe(6);
    expect(count(t("Zürich, déjà vu"))).toBe(3);
    expect(count()).toBe(0);
  });

  it("does not divide a word that is partly formatted", () => {
    expect(count(t("un"), t("believ", "bold"), t("able"))).toBe(1);
  });

  it("counts the title of a link, and divides at a line break", () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    expect(
      count(
        t("See "),
        { type: "pageMention", attrs: { id, title: "Trip to Norway" } },
        { type: "hardBreak" },
        t("Then"),
      ),
    ).toBe(5);
  });
});

it("says how long it takes to read", () => {
  expect(describeLength(1)).toBe("1 word, 1 min to read");
  expect(describeLength(1250)).toBe("1,250 words, 5 min to read");
});
