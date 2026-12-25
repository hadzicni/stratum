import { getSchema } from "@tiptap/core";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "@/lib/editor/extensions";
import { slashQuery } from "@/lib/editor/menus/slash-menu";

const schema = getSchema(contentExtensions);
const { getQuery: getSlashQuery } = slashQuery;
const plugins = slashQuery.extension.config.addProseMirrorPlugins!.call(
  {} as never,
);

const start = (text: string, type = "paragraph") => {
  const state = EditorState.create({
    plugins,
    doc: schema.nodes.doc.create(
      null,
      schema.nodes[type].create(null, text ? schema.text(text) : null),
    ),
  });
  return state.apply(state.tr.setSelection(TextSelection.atEnd(state.doc)));
};
const type = (state: EditorState, text: string) =>
  [...text].reduce(
    (current, letter) => current.apply(current.tr.insertText(letter)),
    state,
  );

describe("getSlashQuery", () => {
  it("opens for a slash at the start of a word and follows the text", () => {
    expect(getSlashQuery(type(start(""), "/"))).toEqual({
      from: 1,
      to: 2,
      text: "",
    });
    expect(getSlashQuery(type(start("a "), "/head"))?.text).toBe("head");
    // Some keyboards insert whole words.
    const words = start("a ");
    expect(getSlashQuery(words.apply(words.tr.insertText("/he")))?.text).toBe(
      "he",
    );
  });

  it("stays closed within a word, for old slashes and in code", () => {
    expect(getSlashQuery(type(start("and"), "/or"))).toBeNull();
    expect(getSlashQuery(start("/"))).toBeNull();
    expect(getSlashQuery(type(start("/"), "a"))).toBeNull();
    expect(getSlashQuery(type(start("", "codeBlock"), "/"))).toBeNull();
  });

  it("closes when the slash is deleted or the cursor leaves", () => {
    const open = type(start("a "), "/h");
    expect(getSlashQuery(open)).not.toBeNull();
    expect(getSlashQuery(open.apply(open.tr.delete(3, 5)))).toBeNull();
    expect(
      getSlashQuery(
        open.apply(open.tr.setSelection(TextSelection.create(open.doc, 1))),
      ),
    ).toBeNull();
    expect(getSlashQuery(type(open, "  "))).toBeNull();
  });
});
