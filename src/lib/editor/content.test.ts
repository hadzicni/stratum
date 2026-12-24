import { describe, expect, it } from "vitest";

import { MAX_CONTENT_LENGTH, parsePageContent } from "./content";

const text = (value: string, marks?: object[]) => ({
  type: "text",
  text: value,
  ...(marks && { marks }),
});
const paragraph = (...content: object[]) => ({ type: "paragraph", content });
const parse = (...content: object[]) =>
  parsePageContent(JSON.stringify({ type: "doc", content }));
const invalid = { error: expect.any(String) };

describe("parsePageContent", () => {
  it("keeps every kind of block", () => {
    const content = [
      { type: "heading", attrs: { level: 1 }, content: [text("Plan")] },
      paragraph(
        text("bold", [{ type: "bold" }]),
        text("link", [
          { type: "link", attrs: { href: "https://example.com" } },
        ]),
      ),
      {
        type: "bulletList",
        content: [{ type: "listItem", content: [paragraph(text("one"))] }],
      },
      {
        type: "orderedList",
        attrs: { start: 3, type: null },
        content: [{ type: "listItem", content: [paragraph(text("two"))] }],
      },
      {
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: true },
            content: [paragraph(text("done"))],
          },
        ],
      },
      { type: "blockquote", content: [paragraph(text("quote"))] },
      {
        type: "codeBlock",
        attrs: { language: "ts" },
        content: [text("let a = 1;")],
      },
      { type: "horizontalRule" },
      {
        type: "callout",
        attrs: { icon: "⚠️" },
        content: [paragraph(text("Careful"))],
      },
    ];
    expect(parse(...content)).toEqual({
      content: { type: "doc", content },
      text: "Plan\nboldlink\none\ntwo\ndone\nquote\nlet a = 1;\nCareful",
    });
  });

  it("drops attributes the editor does not know", () => {
    const result = parse({
      ...paragraph(
        text("a", [
          {
            type: "link",
            attrs: { href: "https://example.com", onclick: "alert(1)" },
          },
        ]),
      ),
      attrs: { style: "position:fixed" },
    });
    expect(JSON.stringify(result)).not.toMatch(/onclick|style/);
  });

  it.each(["javascript:alert(1)", "/account", "", null, ["https://a.ch"]])(
    "rejects a link to %s",
    (href) => {
      expect(
        parse(paragraph(text("a", [{ type: "link", attrs: { href } }]))),
      ).toEqual(invalid);
    },
  );

  it.each([
    { type: "heading", attrs: { level: 7 } },
    { type: "heading", attrs: { level: "1 onclick" } },
    { type: "callout", attrs: { icon: "<b>" }, content: [paragraph()] },
    { type: "callout", attrs: { icon: "⚠️" } },
    { type: "codeBlock", attrs: { language: '"><script>' } },
    { type: "bulletList", content: [paragraph()] },
    {
      type: "taskList",
      content: [
        {
          type: "taskItem",
          attrs: { checked: "yes" },
          content: [paragraph()],
        },
      ],
    },
    { type: "image", attrs: { src: "https://example.com/a.png" } },
    { type: "iframe" },
    { type: "text", text: "outside a paragraph" },
    paragraph(text("")),
  ])("rejects %j", (node) => {
    expect(parse(node)).toEqual(invalid);
  });

  it.each([undefined, null, 1, {}, "", "null", "[]", "{", '{"type":"text"}'])(
    "rejects %j instead of a document",
    (value) => {
      expect(parsePageContent(value)).toEqual(invalid);
    },
  );

  it("rejects a page that is too long or nested too deeply", () => {
    expect(parse(paragraph(text("a".repeat(MAX_CONTENT_LENGTH))))).toEqual(
      invalid,
    );
    let quote: object = paragraph(text("deep"));
    for (let depth = 0; depth < 5000; depth += 1) {
      quote = { type: "blockquote", content: [quote] };
    }
    expect(parse(quote)).toEqual(invalid);
  });

  it("replaces characters that the database cannot store", () => {
    expect(parse(paragraph(text("a\0b\uD800c")))).toMatchObject({
      text: "a\uFFFDb\uFFFDc",
    });
  });
});
