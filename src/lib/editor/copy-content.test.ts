import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { copyContent } from "./copy-content";

const task = (id: string | null) => ({
  type: "task",
  attrs: { id, text: "" },
});
const mention = (type: string, id: string) => ({
  type,
  attrs: { id, title: "" },
});
const quote = (...content: JSONContent[]) => ({ type: "blockquote", content });
const doc = (...content: JSONContent[]) => ({ type: "doc", content });

const ids = {
  blocks: new Map([["b", "b2"]]),
  pages: new Map([["p", "p2"]]),
  tasks: new Map([["t", "t2"]]),
};

describe("copyContent", () => {
  it("gives blocks and links the IDs of the copies", () => {
    const paragraph = {
      type: "paragraph",
      content: [
        { type: "text", text: "See " },
        mention("pageMention", "p"),
        mention("pageMention", "other"),
        mention("taskMention", "t"),
      ],
    };
    expect(
      copyContent(doc(quote(task("b")), paragraph, task(null)), ids),
    ).toEqual(
      doc(
        quote(task("b2")),
        {
          type: "paragraph",
          content: [
            { type: "text", text: "See " },
            mention("pageMention", "p2"),
            mention("pageMention", "other"),
            mention("taskMention", "t2"),
          ],
        },
        task(null),
      ),
    );
  });

  it("leaves out deleted tasks, but nothing stays empty", () => {
    expect(copyContent(doc(quote(task("gone")), task("gone")), ids)).toEqual(
      doc(quote({ type: "paragraph" })),
    );
    expect(copyContent(doc(task("gone")), ids)).toEqual(
      doc({ type: "paragraph" }),
    );
  });
});
