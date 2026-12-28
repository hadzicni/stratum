import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export type Search = { text: string; matchCase: boolean };
type Match = { from: number; to: number };

/** More of them would only slow the page down. */
export const MAX_MATCHES = 1000;

type FindState = {
  search: Search;
  matches: Match[];
  /** Which of the matches is the current one, the first from this position on. */
  at: number;
  current: number;
  decorations: DecorationSet;
};

/** Finds a text in the lines of a document, also where it is partly formatted. */
export function findMatches(
  doc: Node,
  { text, matchCase }: Search,
  max = Infinity,
): Match[] {
  const matches: Match[] = [];
  if (!text) {
    return matches;
  }
  // Unlike lower case letters, this never changes the length of the text.
  const pattern = new RegExp(
    text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&"),
    matchCase ? "gu" : "giu",
  );
  doc.descendants((node, pos) => {
    if (matches.length >= max) {
      return false;
    }
    if (!node.isTextblock) {
      return true;
    }
    // What is no text has the length that it takes in the document.
    const line = node.textBetween(0, node.content.size, "", "\uFFFC");
    for (const { index, 0: found } of line.matchAll(pattern)) {
      const from = pos + 1 + index;
      matches.push({ from, to: from + found.length });
      if (matches.length >= max) {
        break;
      }
    }
    return false;
  });
  return matches;
}

const key = new PluginKey<FindState | null>("find");

function find(doc: Node, search: Search, at: number): FindState {
  const matches = findMatches(doc, search, MAX_MATCHES);
  const next = matches.findIndex(({ from }) => from >= at);
  const current = next < 0 ? 0 : next;
  return {
    search,
    matches,
    at,
    current,
    decorations: DecorationSet.create(
      doc,
      matches.map(({ from, to }, index) =>
        Decoration.inline(from, to, {
          "data-found": index === current ? "current" : "",
        }),
      ),
    ),
  };
}

/** What was found, or null while nothing is searched for. */
export const getFound = (state: EditorState) => key.getState(state) ?? null;

/** Searches from the cursor on, or ends the search. */
export function setSearch(
  state: EditorState,
  search: Search | null,
): Transaction {
  const at = getFound(state)?.at ?? state.selection.from;
  return state.tr.setMeta(key, { search, at });
}

/** Selects the current match, which unfolds what hides it. */
export function selectCurrent(state: EditorState): Transaction | null {
  const found = getFound(state);
  const match = found?.matches[found.current];
  return match
    ? state.tr.setSelection(
        TextSelection.create(state.doc, match.from, match.to),
      )
    : null;
}

/** Goes to the next or previous match, and from the last one to the first. */
export function stepToMatch(
  state: EditorState,
  step: 1 | -1,
): Transaction | null {
  const found = getFound(state);
  if (!found?.matches.length) {
    return null;
  }
  const { matches, current, search } = found;
  const { from, to } =
    matches[(current + step + matches.length) % matches.length];
  return state.tr
    .setSelection(TextSelection.create(state.doc, from, to))
    .setMeta(key, { search, at: from });
}

/** Replaces the current match, and goes on to the next one. */
export function replaceCurrent(
  state: EditorState,
  text: string,
): Transaction | null {
  const found = getFound(state);
  const match = found?.matches[found.current];
  if (!match) {
    return null;
  }
  const { from, to } = match;
  return state.tr
    .insertText(text, from, to)
    .setMeta(key, { search: found.search, at: from + text.length });
}

/** Replaces every match in one step that can be undone. */
export function replaceAll(
  state: EditorState,
  text: string,
): { tr: Transaction; count: number } | null {
  const found = getFound(state);
  const matches = found ? findMatches(state.doc, found.search) : [];
  if (matches.length === 0) {
    return null;
  }
  const { tr } = state;
  // From the end, so that the positions before it stay the same.
  for (const { from, to } of matches.toReversed()) {
    tr.insertText(text, from, to);
  }
  return { tr, count: matches.length };
}

/** Marks what is searched for in a page. */
export const Find = Extension.create({
  name: "find",
  addProseMirrorPlugins: () => [
    new Plugin<FindState | null>({
      key,
      state: {
        init: () => null,
        apply(tr, value) {
          const change = tr.getMeta(key) as
            { search: Search | null; at: number } | undefined;
          const search = change ? change.search : value?.search;
          if (!search) {
            return null;
          }
          if (change) {
            return find(tr.doc, search, change.at);
          }
          return tr.docChanged
            ? find(tr.doc, search, tr.mapping.map(value!.at, -1))
            : value;
        },
      },
      props: {
        decorations: (state) => key.getState(state)?.decorations,
      },
    }),
  ],
});
