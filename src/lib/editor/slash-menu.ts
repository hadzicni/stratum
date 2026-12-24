import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";

/** What was typed after a "/", and the range of both. */
export type SlashQuery = { from: number; to: number; text: string };

const slashMenuKey = new PluginKey<SlashQuery | null>("slashMenu");
const MAX_QUERY_LENGTH = 24;

export const getSlashQuery = (state: EditorState) =>
  slashMenuKey.getState(state) ?? null;

/** Reads the query between a "/" and the cursor, if there still is one. */
function readQuery(state: EditorState, from: number): SlashQuery | null {
  const { $from, empty } = state.selection;
  if (
    !empty ||
    $from.pos <= from ||
    from < $from.start() ||
    $from.parent.type.spec.code
  ) {
    return null;
  }
  const typed = state.doc.textBetween(from, $from.pos, "\n", "\n");
  const text = typed.slice(1);
  return typed.startsWith("/") &&
    text.length <= MAX_QUERY_LENGTH &&
    !/^\s|\n|\s\s/.test(text)
    ? { from, to: $from.pos, text }
    : null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    slashMenu: { closeSlashMenu: () => ReturnType };
  }
}

/** Notices when "/" is typed at the start of a word, to offer blocks. */
export const SlashMenuExtension = Extension.create({
  name: "slashMenu",
  addCommands() {
    return {
      closeSlashMenu:
        () =>
        ({ tr }) => {
          tr.setMeta(slashMenuKey, "close");
          return true;
        },
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin<SlashQuery | null>({
        key: slashMenuKey,
        state: {
          init: () => null,
          apply(tr, current, _, state) {
            if (tr.getMeta(slashMenuKey) === "close") {
              return null;
            }
            if (current) {
              return readQuery(state, tr.mapping.map(current.from, -1));
            }
            // Only typing opens the menu, not moving next to an old "/" or pasting.
            if (
              !tr.docChanged ||
              tr.getMeta("history$") ||
              tr.getMeta("paste")
            ) {
              return null;
            }
            const { $from } = state.selection;
            const before = $from.parent.textBetween(
              0,
              $from.parentOffset,
              "\n",
              "\n",
            );
            const match = /(?:^|\s)(\/[^\s/]*)$/.exec(before);
            if (!match) {
              return null;
            }
            const from = $from.pos - match[1].length;
            let isNew = false;
            tr.mapping.maps.at(-1)?.forEach((_from, _to, start, end) => {
              isNew ||= start <= from && end === $from.pos;
            });
            return isNew ? readQuery(state, from) : null;
          },
        },
        props: {
          handleDOMEvents: {
            blur: (view) => {
              if (getSlashQuery(view.state)) {
                view.dispatch(view.state.tr.setMeta(slashMenuKey, "close"));
              }
              return false;
            },
          },
        },
      }),
    ];
  },
});
