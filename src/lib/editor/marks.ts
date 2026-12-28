import { Mark, markInputRule, markPasteRule } from "@tiptap/core";

/** A line below the text. It is stronger than the one of a link. */
export const Underline = Mark.create({
  name: "underline",
  // Not the style, which other sites also give to links.
  parseHTML: () => [{ tag: "u" }],
  renderHTML: ({ HTMLAttributes }) => ["u", HTMLAttributes, 0],
  addKeyboardShortcuts() {
    return { "Mod-u": () => this.editor.commands.toggleMark(this.name) };
  },
});

/** Text between two pairs of "=", such as "==this==". */
const HIGHLIGHT = /(?:^|\s)(==(?!\s)((?:[^=]|=(?!=))+)(?<!\s)==)/;

/** Text that was gone over with a marker, which has only one color. */
export const Highlight = Mark.create({
  name: "highlight",
  parseHTML: () => [{ tag: "mark" }],
  renderHTML: ({ HTMLAttributes }) => ["mark", HTMLAttributes, 0],
  addKeyboardShortcuts() {
    return { "Mod-Shift-h": () => this.editor.commands.toggleMark(this.name) };
  },
  addInputRules() {
    return [
      markInputRule({
        find: new RegExp(`${HIGHLIGHT.source}$`),
        type: this.type,
      }),
    ];
  },
  addPasteRules() {
    return [
      markPasteRule({
        find: new RegExp(HIGHLIGHT.source, "g"),
        type: this.type,
      }),
    ];
  },
});
