import { getSchema } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "./extensions";
import { getCurrentHeading, getOutline } from "./outline";

const schema = getSchema(contentExtensions);
const text = (value: string) => ({ type: "text", text: value });
const heading = (level: number, value: string) => ({
  type: "heading",
  attrs: { level },
  content: value ? [text(value)] : [],
});

describe("getOutline", () => {
  it("leaves out what a toggle hides, but not its title", () => {
    const toggle = (open: boolean) => ({
      type: "toggle",
      attrs: { open },
      content: [heading(1, "Title"), heading(2, "Inside")],
    });
    const list = (open: boolean) =>
      getOutline(
        schema.nodeFromJSON({ type: "doc", content: [toggle(open)] }),
      ).map(({ text }) => text);
    expect(list(true)).toEqual(["Title", "Inside"]);
    expect(list(false)).toEqual(["Title"]);
  });

  it("lists all headings in order, also inside other blocks", () => {
    const doc = schema.nodeFromJSON({
      type: "doc",
      content: [
        heading(1, "Route "),
        { type: "paragraph", content: [text("By train")] },
        { type: "callout", content: [heading(3, "Tickets")] },
        heading(2, ""),
      ],
    });
    expect(getOutline(doc)).toEqual([
      { level: 1, text: "Route" },
      { level: 3, text: "Tickets" },
      { level: 2, text: "" },
    ]);
  });
});

describe("getCurrentHeading", () => {
  it("is the last heading above the line", () => {
    expect(getCurrentHeading([-300, 40, 500], 120, false)).toBe(1);
    expect(getCurrentHeading([200, 400], 120, false)).toBe(-1);
  });

  it("is the last one at the end of the page", () => {
    expect(getCurrentHeading([-300, 40, 500], 120, true)).toBe(2);
    expect(getCurrentHeading([], 120, true)).toBe(-1);
  });
});
