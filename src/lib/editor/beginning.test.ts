import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { getBeginning } from "./beginning";

const paragraph = (text?: string): JSONContent => ({
  type: "paragraph",
  ...(text && { content: [{ type: "text", text }] }),
});
const doc = (...content: JSONContent[]): JSONContent => ({
  type: "doc",
  content,
});

describe("getBeginning", () => {
  it("is null without any text", () => {
    expect(getBeginning(null)).toBeNull();
    expect(getBeginning(doc(paragraph(), paragraph()))).toBeNull();
  });

  it("leaves out empty lines at the start, but not between the text", () => {
    expect(
      getBeginning(
        doc(paragraph(), paragraph("A"), paragraph(), paragraph("B")),
      ),
    ).toEqual(doc(paragraph("A"), paragraph(), paragraph("B")));
  });

  it("ends after a few blocks, or once there is enough text", () => {
    const many = Array.from({ length: 30 }, () => paragraph("Short"));
    expect(getBeginning(doc(...many))?.content).toHaveLength(10);

    const long = paragraph("x".repeat(800));
    expect(getBeginning(doc(long, long))?.content).toEqual([long]);
  });
});
