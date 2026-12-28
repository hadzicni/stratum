import { getSchema } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { contentExtensions } from "@/lib/editor/extensions";
import {
  Find,
  findMatches,
  getFound,
  replaceAll,
  replaceCurrent,
  setSearch,
  stepToMatch,
} from "@/lib/editor/find";

const schema = getSchema(contentExtensions);
const { nodes, marks } = schema;
const t = (text: string, bold = false) =>
  schema.text(text, bold ? [marks.bold.create()] : []);
const p = (...content: Node[]) => nodes.paragraph.create(null, content);
const docOf = (...content: Node[]) => nodes.doc.create(null, content);

const [plugin] = Find.config.addProseMirrorPlugins!.call(null as never);

/** A page in which a text is searched for from a position on. */
function search(doc: Node, text: string, at = 1) {
  const state = EditorState.create({
    doc,
    plugins: [plugin],
    selection: TextSelection.create(doc, at),
  });
  return state.apply(setSearch(state, { text, matchCase: false }));
}
const getLines = ({ doc }: EditorState) =>
  doc.children.map((node) => node.textContent);

describe("findMatches", () => {
  const find = (text: string, matchCase = false, doc?: Node) =>
    findMatches(
      doc ?? docOf(p(t("One "), t("two", true), t("three")), p(t("Two (2)"))),
      { text, matchCase },
    );

  it("finds a text in any case, also where it is partly bold", () => {
    expect(find("two")).toEqual([
      { from: 5, to: 8 },
      { from: 15, to: 18 },
    ]);
    expect(find("two", true)).toEqual([{ from: 5, to: 8 }]);
    expect(find("twothr")).toEqual([{ from: 5, to: 11 }]);
    expect(find("")).toEqual([]);
  });

  it("takes signs as they are, and does not go over the end of a line", () => {
    expect(find("(2)")).toHaveLength(1);
    expect(find(".")).toEqual([]);
    expect(find("threeTwo")).toEqual([]);
  });

  it("knows where it is behind something that is no text", () => {
    const doc = docOf(p(t("a"), nodes.hardBreak.create(), t("İb")));
    expect(find("b", false, doc)).toEqual([{ from: 4, to: 5 }]);
  });
});

describe("a search", () => {
  const doc = docOf(p(t("a b a")), p(t("a")));

  it("starts at the cursor and goes around", () => {
    let state = search(doc, "a", 3);
    expect(getFound(state)).toMatchObject({ current: 1 });
    state = state.apply(stepToMatch(state, 1)!);
    expect(getFound(state)).toMatchObject({ current: 2 });
    state = state.apply(stepToMatch(state, 1)!);
    expect(getFound(state)).toMatchObject({ current: 0 });
    state = state.apply(stepToMatch(state, -1)!);
    expect(getFound(state)).toMatchObject({ current: 2 });
    expect(state.selection).toMatchObject({ from: 8, to: 9 });
  });

  it("replaces one after the other, but not what it just wrote", () => {
    let state = search(doc, "a");
    state = state.apply(replaceCurrent(state, "aa")!);
    expect(getLines(state)).toEqual(["aa b a", "a"]);
    expect(getFound(state)).toMatchObject({ current: 2 });
    state = state.apply(replaceCurrent(state, "")!);
    expect(getLines(state)).toEqual(["aa b ", "a"]);
  });

  it("replaces everything at once and keeps the format", () => {
    const state = search(docOf(p(t("a"), t("a", true)), p(t("A"))), "a");
    const { tr, count } = replaceAll(state, "xy")!;
    expect(count).toBe(3);
    expect(tr.doc.toString()).toBe(
      'doc(paragraph("xy", bold("xy")), paragraph("xy"))',
    );
    expect(replaceAll(search(doc, "z"), "x")).toBeNull();
  });

  it("follows changes of the page, and ends", () => {
    let state = search(doc, "a", 8);
    state = state.apply(state.tr.insertText("a a ", 1));
    expect(getFound(state)).toMatchObject({ current: 4 });
    state = state.apply(setSearch(state, null));
    expect(getFound(state)).toBeNull();
  });
});
