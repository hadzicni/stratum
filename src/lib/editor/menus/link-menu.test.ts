import { getSchema } from "@tiptap/core";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "@/lib/editor/extensions";
import { linkQuery } from "@/lib/editor/menus/link-menu";

const schema = getSchema(contentExtensions);
const plugins = linkQuery.extension.config.addProseMirrorPlugins!.call(
  {} as never,
);

const start = (text: string) => {
  const state = EditorState.create({
    plugins,
    doc: schema.nodes.doc.create(
      null,
      schema.nodes.paragraph.create(null, text ? schema.text(text) : null),
    ),
  });
  return state.apply(state.tr.setSelection(TextSelection.atEnd(state.doc)));
};
const type = (state: EditorState, text: string) =>
  [...text].reduce(
    (current, letter) => current.apply(current.tr.insertText(letter)),
    state,
  );

describe("linkQuery", () => {
  it("opens with the second bracket and follows the name with its spaces", () => {
    expect(linkQuery.getQuery(type(start("see "), "["))).toBeNull();
    expect(linkQuery.getQuery(type(start("see "), "[["))).toEqual({
      from: 5,
      to: 7,
      text: "",
    });
    expect(linkQuery.getQuery(type(start("see"), "[[Trip to No"))?.text).toBe(
      "Trip to No",
    );
    // As the menu for blocks inserts it.
    const state = start("");
    expect(
      linkQuery.getQuery(state.apply(state.tr.insertText("[["))),
    ).not.toBeNull();
  });

  it("closes with a bracket, and stays closed for old ones", () => {
    expect(linkQuery.getQuery(type(start(""), "[[a]"))).toBeNull();
    expect(linkQuery.getQuery(type(start(""), "[[ "))).toBeNull();
    expect(linkQuery.getQuery(type(start("[[a"), "b"))).toBeNull();
    expect(
      linkQuery.getQuery(
        type(start(""), "[[a").apply(type(start(""), "[[a").tr.delete(2, 4)),
      ),
    ).toBeNull();
  });
});
