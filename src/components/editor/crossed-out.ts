import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const key = new PluginKey<DecorationSet>("crossedOut");

function decorate(doc: Node): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    const text = node.firstChild;
    if (node.type.name === "taskItem" && text?.content.size) {
      decorations.push(
        Decoration.inline(pos + 2, pos + 2 + text.content.size, {
          class: "crossed-out",
          ...(node.attrs.checked && { "data-done": "" }),
        }),
      );
    }
    return !node.isTextblock;
  });
  return DecorationSet.create(doc, decorations);
}

/** The line through a checked item. It is there before, so that it can be drawn. */
export const CrossedOut = Extension.create({
  name: "crossedOut",
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, { doc }) => decorate(doc),
        apply: (tr, decorations) =>
          tr.docChanged ? decorate(tr.doc) : decorations,
      },
      props: { decorations: (state) => key.getState(state) },
    }),
  ],
});
