import { describe, expect, it } from "vitest";

import {
  getLinkedPageIds,
  getLinkedTaskIds,
  getTaskIds,
} from "@/lib/editor/blocks/block-ids";
import { MAX_CONTENT_LENGTH, parsePageContent } from "@/lib/editor/content";

const text = (value: string, marks?: object[]) => ({
  type: "text",
  text: value,
  ...(marks && { marks }),
});
const paragraph = (...content: object[]) => ({ type: "paragraph", content });
const parse = (...content: object[]) =>
  parsePageContent(JSON.stringify({ type: "doc", content }));
const ID = "00000000-0000-4000-8000-000000000001";
const invalid = { error: expect.any(String) };

describe("getLinkedPageIds and getLinkedTaskIds", () => {
  it("finds links to pages anywhere, each once", () => {
    const link = { type: "pageMention", attrs: { id: ID, title: "Budget" } };
    const content = {
      type: "doc",
      content: [
        paragraph(link, link),
        { type: "blockquote", content: [paragraph(link)] },
        { type: "task", attrs: { id: ID.replace("1", "2"), text: "" } },
      ],
    };
    expect(getLinkedPageIds(content)).toEqual([ID]);
    expect(getLinkedTaskIds(content)).toEqual([]);
    expect(getLinkedPageIds(null)).toEqual([]);
  });

  it("tells links to tasks from the tasks of the page", () => {
    const link = { type: "taskMention", attrs: { id: ID, title: "Pack" } };
    const content = { type: "doc", content: [paragraph(link)] };
    expect(getLinkedTaskIds(content)).toEqual([ID]);
    expect(getTaskIds(content)).toEqual([]);
    expect(parse(paragraph(link))).toMatchObject({ content });
  });

  it("takes links with a title as long as it may be, and cleans it", () => {
    const title = `${"x".repeat(199)}🏔️`.slice(0, 201);
    const link = { type: "pageMention", attrs: { id: ID, title } };
    expect(parse(paragraph(link))).toMatchObject({
      content: { content: [paragraph(link)] },
    });
    link.attrs.title = "a\0b\ud800";
    expect(parse(paragraph(link))).toMatchObject({
      content: {
        content: [
          paragraph({ ...link, attrs: { id: ID, title: "a\uFFFDb\uFFFD" } }),
        ],
      },
    });
  });

  it("refuses links without a page or task", () => {
    for (const attrs of [
      { id: null, title: "" },
      { id: "x", title: "" },
      { id: ID, title: 1 },
      { id: ID, title: "a".repeat(201) },
    ]) {
      for (const type of ["pageMention", "taskMention"]) {
        expect(parse(paragraph({ type, attrs }))).toEqual(invalid);
      }
    }
  });
});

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
        attrs: { icon: "warning" },
        content: [paragraph(text("Careful"))],
      },
      {
        type: "toggle",
        attrs: { open: false },
        content: [
          { type: "heading", attrs: { level: 2 }, content: [text("More")] },
          paragraph(text("Hidden")),
        ],
      },
      paragraph(text("See "), {
        type: "pageMention",
        attrs: { id: ID, title: "Budget" },
      }),
      { type: "task", attrs: { id: ID, text: "" } },
      { type: "task", attrs: { id: null, text: "Not added yet" } },
    ];
    expect(parse(...content)).toEqual({
      content: { type: "doc", content },
      text: "Plan\nboldlink\none\ntwo\ndone\nquote\nlet a = 1;\nCareful\nMore\nHidden\nSee ",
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
    { type: "callout", attrs: { icon: null }, content: [paragraph()] },
    { type: "callout", attrs: { icon: "warning" } },
    { type: "codeBlock", attrs: { language: '"><script>' } },
    { type: "task", attrs: { id: "1" } },
    { type: "task", attrs: { id: null, text: { length: 1 } } },
    { type: "task", attrs: { id: null, text: "a".repeat(201) } },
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

describe("getTaskIds", () => {
  it("finds every task once, also in other blocks", () => {
    const task = (id: string | null) => ({ type: "task", attrs: { id } });
    const other = ID.replace("1", "2");
    expect(
      getTaskIds({
        type: "doc",
        content: [
          task(ID),
          task(null),
          { type: "callout", content: [task(other), task(ID)] },
        ],
      }),
    ).toEqual([ID, other]);
    expect(getTaskIds(null)).toEqual([]);
  });
});
