import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import {
  getTokens,
  loadLanguage,
  type Token,
} from "@/lib/editor/code/code-tokens";
import { getLanguage, type LanguageId } from "@/lib/editor/code/languages";

/** Set on a transaction with the language whose colors now appear. */
export const COLORED = "codeColored";

const key = new PluginKey<DecorationSet>("codeColors");

/** Kept by block, so that typing only looks at the code that changes. */
const known = new WeakMap<Node, Token[]>();

function forEachCode(
  doc: Node,
  visit: (node: Node, pos: number, id: LanguageId) => void,
) {
  doc.descendants((node, pos) => {
    if (node.type.name === "codeBlock") {
      const language = getLanguage(node.attrs.language);
      if (language) {
        visit(node, pos, language.id);
      }
    }
    return !node.isTextblock;
  });
}

function decorate(doc: Node, loaded?: LanguageId): DecorationSet {
  const decorations: Decoration[] = [];
  forEachCode(doc, (node, pos, id) => {
    const tokens = known.get(node) ?? getTokens(node.textContent, id);
    if (!tokens) {
      return;
    }
    known.set(node, tokens);
    if (id === loaded) {
      decorations.push(
        Decoration.node(pos, pos + node.nodeSize, { "data-colored": "" }),
      );
    }
    for (const { from, to, kind } of tokens) {
      decorations.push(
        Decoration.inline(pos + 1 + from, pos + 1 + to, { "data-token": kind }),
      );
    }
  });
  return DecorationSet.create(doc, decorations);
}

/** Shows code in the colors of its language, which is loaded when it is needed. */
export const CodeColors = Extension.create({
  name: "codeColors",
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, { doc }) => decorate(doc),
        apply: (tr, decorations) => {
          const loaded: LanguageId | undefined = tr.getMeta(COLORED);
          return tr.docChanged || loaded
            ? decorate(tr.doc, loaded)
            : decorations;
        },
      },
      props: { decorations: (state) => key.getState(state) },
      view: (view) => {
        const asked = new Set<LanguageId>();
        const load = () =>
          forEachCode(view.state.doc, (node, _, id) => {
            if (known.has(node) || asked.has(id)) {
              return;
            }
            asked.add(id);
            loadLanguage(id).then(
              () => {
                if (!view.isDestroyed) {
                  view.dispatch(view.state.tr.setMeta(COLORED, id));
                }
              },
              // The code stays readable without its colors.
              () => asked.delete(id),
            );
          });
        load();
        return {
          update: (_, before) => {
            if (view.state.doc !== before.doc) {
              load();
            }
          },
        };
      },
    }),
  ],
});
