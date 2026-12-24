import type { Node } from "@tiptap/pm/model";

/** A heading of a page. */
export type OutlineEntry = { level: number; text: string };

/** From how many headings on a page has an outline. */
export const MIN_HEADINGS = 3;

/**
 * Lists the headings of a page from top to bottom, also those without text, but
 * not those that a toggle hides.
 */
export function getOutline(doc: Node): OutlineEntry[] {
  const entries: OutlineEntry[] = [];
  doc.descendants((node, _, parent, index) => {
    if (parent?.type.name === "toggle" && !parent.attrs.open && index > 0) {
      return false;
    }
    if (node.type.name === "heading") {
      entries.push({ level: node.attrs.level, text: node.textContent.trim() });
    }
    return !node.isTextblock;
  });
  return entries;
}

/**
 * Finds the heading that belongs to what is being read: the last one above a
 * line, or -1 before the first. At the end of the page it is the last one,
 * which may never get that far up.
 */
export function getCurrentHeading(
  tops: number[],
  line: number,
  atEnd: boolean,
): number {
  return atEnd ? tops.length - 1 : tops.findLastIndex((top) => top <= line);
}
