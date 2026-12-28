import type { JSONContent } from "@tiptap/core";

const MAX_BLOCKS = 10;
const ENOUGH_TEXT = 700;

/** The first blocks of a page, as many as a preview can show. */
export function getBeginning(content: JSONContent | null): JSONContent | null {
  const blocks: JSONContent[] = [];
  let length = 0;
  for (const block of content?.content ?? []) {
    // Empty lines at the start would only push the text down.
    if (blocks.length === 0 && block.type === "paragraph" && !block.content) {
      continue;
    }
    // Would only list the headings of the beginning.
    if (block.type === "contents") {
      continue;
    }
    if (blocks.length === MAX_BLOCKS || length >= ENOUGH_TEXT) {
      break;
    }
    blocks.push(block);
    length += countText(block);
  }
  return blocks.length > 0 ? { type: "doc", content: blocks } : null;
}

const countText = ({ text = "", content = [] }: JSONContent): number =>
  content.reduce((sum, child) => sum + countText(child), text.length);
