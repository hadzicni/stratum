import type { Node } from "@tiptap/pm/model";

/** Finds where the text of a document starts and ends, if it has lines of text. */
export function getTextRange(doc: Node): { from: number; to: number } | null {
  let range: { from: number; to: number } | null = null;
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      const start = pos + 1;
      range = { from: range?.from ?? start, to: start + node.content.size };
    }
  });
  return range;
}
