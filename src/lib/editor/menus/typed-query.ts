import { Extension, type Editor } from "@tiptap/core";
import type { ResolvedPos } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";

/** What was typed after the opening characters, and the range of both. */
export type TypedQuery = { from: number; to: number; text: string };

type Options = {
  name: string;
  /** What starts a query, such as "/". */
  opening: string;
  /** Finds a query right before the cursor. Its first group is all of the query. */
  start: RegExp;
  /** Ends the query when the text after the opening characters matches. */
  end: RegExp;
  maxLength: number;
  /** Whether a query can start at a position. */
  isAllowed?: ($pos: ResolvedPos) => boolean;
};

/** Notices when something like "/" is typed, to offer what fits the text after it. */
export function createTypedQuery({
  name,
  opening,
  start,
  end,
  maxLength,
  isAllowed = () => true,
}: Options) {
  const key = new PluginKey<TypedQuery | null>(name);

  const getQuery = (state: EditorState) => key.getState(state) ?? null;

  /** Reads the query between the opening and the cursor, if there still is one. */
  function readQuery(state: EditorState, from: number): TypedQuery | null {
    const { $from, empty } = state.selection;
    if (
      !empty ||
      $from.pos < from + opening.length ||
      from < $from.start() ||
      $from.parent.type.spec.code ||
      !isAllowed($from)
    ) {
      return null;
    }
    const typed = state.doc.textBetween(from, $from.pos, "\n", "\n");
    const text = typed.slice(opening.length);
    return typed.startsWith(opening) &&
      text.length <= maxLength &&
      !end.test(text)
      ? { from, to: $from.pos, text }
      : null;
  }

  const plugin = () =>
    new Plugin<TypedQuery | null>({
      key,
      state: {
        init: () => null,
        apply(tr, current, _, state) {
          if (tr.getMeta(key) === "close") {
            return null;
          }
          if (current) {
            return readQuery(state, tr.mapping.map(current.from, -1));
          }
          // Only typing opens the menu, not moving next to an old "/" or pasting.
          if (!tr.docChanged || tr.getMeta("history$") || tr.getMeta("paste")) {
            return null;
          }
          const { $from } = state.selection;
          const match = start.exec(
            $from.parent.textBetween(0, $from.parentOffset, "\n", "\n"),
          );
          if (!match) {
            return null;
          }
          const from = $from.pos - match[1].length;
          let isNew = false;
          tr.mapping.maps.at(-1)?.forEach((_from, _to, start, end) => {
            isNew ||= start < from + opening.length && end === $from.pos;
          });
          return isNew ? readQuery(state, from) : null;
        },
      },
      props: {
        handleDOMEvents: {
          blur: (view) => {
            if (getQuery(view.state)) {
              view.dispatch(view.state.tr.setMeta(key, "close"));
            }
            return false;
          },
        },
      },
    });

  return {
    extension: Extension.create({
      name,
      addProseMirrorPlugins: () => [plugin()],
    }),
    getQuery,
    close: (editor: Editor) =>
      editor.view.dispatch(editor.state.tr.setMeta(key, "close")),
  };
}
