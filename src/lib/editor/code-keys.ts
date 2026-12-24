import { Extension } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";

const INDENT = "  ";

/** The code around the selection, or null if it is not within one block of code. */
function getCode({ selection: { $from, $to } }: EditorState) {
  return $from.parent.type.spec.code && $from.sameParent($to)
    ? { start: $from.start(), text: $from.parent.textContent }
    : null;
}

/** Moves the selected lines of code to the right or left. */
export function indentCode(
  state: EditorState,
  direction: "in" | "out",
): Transaction | null {
  const code = getCode(state);
  if (!code) {
    return null;
  }
  const { tr, selection } = state;
  if (selection.empty && direction === "in") {
    return tr.insertText(INDENT);
  }
  const from = selection.from - code.start;
  const to = selection.to - code.start;
  let at = 0;
  for (const line of code.text.split("\n")) {
    const end = at + line.length;
    // A line that the selection only just reaches is not meant.
    if (end >= from && (at < to || at === from)) {
      const pos = tr.mapping.map(code.start + at);
      if (direction === "out") {
        tr.delete(pos, pos + /^(\t| {0,2})/.exec(line)![0].length);
      } else if (line) {
        tr.insertText(INDENT, pos);
      }
    }
    at = end + 1;
  }
  return tr;
}

/** Starts a new line of code below the text of the current one. */
export function breakCode(state: EditorState): Transaction | null {
  const code = getCode(state);
  if (!code) {
    return null;
  }
  const { from } = state.selection;
  const before = code.text.slice(0, from - code.start);
  const line = before.slice(before.lastIndexOf("\n") + 1);
  const indent = /^[\t ]*/.exec(line)![0];
  if (!indent) {
    return null;
  }
  // A line with nothing in it is left empty, so that `Enter` still leaves the code.
  return line.trim()
    ? state.tr.insertText(`\n${indent}`).scrollIntoView()
    : state.tr.delete(from - line.length, from).insertText("\n");
}

/** Keys that are only different in code. */
export const CodeKeys = Extension.create({
  name: "codeKeys",
  priority: 200,
  addKeyboardShortcuts() {
    const run = (change: (state: EditorState) => Transaction | null) => () => {
      const { state, view } = this.editor;
      const tr = change(state);
      if (tr) {
        view.dispatch(tr);
      }
      return tr !== null;
    };
    return {
      Tab: run((state) => indentCode(state, "in")),
      "Shift-Tab": run((state) => indentCode(state, "out")),
      Enter: run(breakCode),
    };
  },
});
