import { Extension, textInputRule } from "@tiptap/core";

/**
 * Turns signs that are typed with several keys into the real ones, except in code.
 * Backspace right after it brings back what was typed.
 */
export const Typography = Extension.create({
  name: "typography",
  addInputRules: () => [
    textInputRule({ find: /(?<![-<])->$/, replace: "→" }),
    textInputRule({ find: /<->$/, replace: "↔" }),
    // Waits for the space, since "<-" may also be the start of "<->".
    textInputRule({ find: /(?:^|\s)(<-)\s$/, replace: "←" }),
    // Three of them at the start of a line are a divider.
    textInputRule({ find: /[^\s-]\s?(--)\s$/, replace: "–" }),
    textInputRule({ find: /(?<!\.)\.\.\.$/, replace: "…" }),
  ],
});
