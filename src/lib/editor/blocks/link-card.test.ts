import { Editor, type JSONContent } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import {
  showAsCard,
  showAsLink,
  toShortAddress,
} from "@/lib/editor/blocks/link-card";
import { parsePageContent } from "@/lib/editor/content";
import { contentExtensions } from "@/lib/editor/extensions";

const href = "https://www.example.com/page/";
const link: JSONContent = {
  type: "text",
  text: "Page",
  marks: [{ type: "link", attrs: { href } }],
};
const p = (...content: JSONContent[]): JSONContent => ({
  type: "paragraph",
  content,
});
const t = (text: string): JSONContent => ({ type: "text", text });
const card = {
  type: "linkCard",
  attrs: { href, title: null, description: "" },
};

/** Shows the link in the content as a card. */
function show(...content: JSONContent[]) {
  const editor = new Editor({
    element: null,
    extensions: contentExtensions,
    content: { type: "doc", content },
  });
  const { doc } = editor.state;
  doc.descendants((node, pos) => {
    if (node.marks.length > 0) {
      editor.view.dispatch(
        editor.state.tr.setSelection(TextSelection.create(doc, pos + 2)),
      );
    }
  });
  const done = editor.commands.command(showAsCard);
  editor.state.doc.check();
  return done && (editor.getJSON().content as JSONContent[]);
}

describe("showAsCard", () => {
  it("takes the place of a line that only has the link", () => {
    expect(show(p(link, t(" ")), p(t("After")))).toMatchObject([
      card,
      p(t("After")),
    ]);
  });

  it("comes below any other line", () => {
    expect(show(p(t("See "), link), p(t("After")))).toMatchObject([
      p(t("See "), link),
      card,
      p(t("After")),
    ]);
    const item = { type: "listItem", content: [p(link)] };
    expect(show({ type: "bulletList", content: [item] })).toMatchObject([
      {
        type: "bulletList",
        content: [
          { type: "listItem", content: [p(link), card, { type: "paragraph" }] },
        ],
      },
    ]);
  });

  it("leaves a line to go on in", () => {
    expect(show(p(link))).toMatchObject([card, { type: "paragraph" }]);
  });

  it("is not there for an email address or other text", () => {
    const mail = { type: "link", attrs: { href: "mailto:a@example.com" } };
    expect(show(p({ ...link, marks: [mail] }))).toBe(false);
    expect(show(p({ ...link, marks: [{ type: "bold" }] }))).toBe(false);
  });
});

it("becomes a link again", () => {
  const editor = new Editor({
    element: null,
    extensions: contentExtensions,
    content: { type: "doc", content: [card] },
  });
  const { doc } = showAsLink(editor.state, 0);
  doc.check();
  expect(doc.toJSON().content).toMatchObject([p({ ...link, text: href })]);
});

it("is only stored with a web address", () => {
  const parse = (attrs: object) =>
    parsePageContent(
      JSON.stringify({
        type: "doc",
        content: [{ ...card, attrs: { ...card.attrs, ...attrs } }],
      }),
    );
  expect(parse({ title: "Title", description: "About" })).toMatchObject({
    text: `Title\nAbout\n${href}`,
  });
  for (const attrs of [
    { href: "javascript:alert(1)" },
    { href: "mailto:a@example.com" },
    { title: 1 },
    { description: null },
  ]) {
    expect(parse(attrs)).toHaveProperty("error");
  }
});

it("shortens an address", () => {
  expect(toShortAddress(href)).toBe("example.com/page");
  expect(toShortAddress("http://example.com")).toBe("example.com");
});
