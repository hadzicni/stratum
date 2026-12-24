import type { JSONContent } from "@tiptap/core";

/**
 * Replaces the blocks and links of a page one by one. What becomes `null` is left
 * out, but nothing that needs a block inside it ends up empty.
 */
export function mapContent(
  content: JSONContent,
  change: (node: JSONContent) => JSONContent | null,
): JSONContent {
  const visit = (node: JSONContent): JSONContent => {
    if (!node.content?.length) {
      return node;
    }
    const inside = node.content.flatMap((child) => {
      const changed = change(child);
      return changed ? [visit(changed)] : [];
    });
    return {
      ...node,
      content: inside.length > 0 ? inside : [{ type: "paragraph" }],
    };
  };
  return visit(content);
}

const withId = (node: JSONContent, id: string): JSONContent => ({
  ...node,
  attrs: { ...node.attrs, id },
});

type NewIds = {
  /** The IDs of the copied task blocks, by those of the originals. */
  blocks: ReadonlyMap<string, string>;
  /** The copied pages and tasks. Links to anything else stay as they are. */
  pages: ReadonlyMap<string, string>;
  tasks: ReadonlyMap<string, string>;
};

/**
 * Copies the content of a page, so that it shows tasks of its own and links to
 * the pages that were copied with it. Blocks of deleted tasks are left out.
 */
export const copyContent = (
  content: JSONContent,
  { blocks, pages, tasks }: NewIds,
): JSONContent =>
  mapContent(content, (node) => {
    const id: string | null | undefined = node.attrs?.id;
    if (!id) {
      return node;
    }
    switch (node.type) {
      case "task": {
        const copy = blocks.get(id);
        return copy ? withId(node, copy) : null;
      }
      case "pageMention":
        return withId(node, pages.get(id) ?? id);
      case "taskMention":
        return withId(node, tasks.get(id) ?? id);
      default:
        return node;
    }
  });
