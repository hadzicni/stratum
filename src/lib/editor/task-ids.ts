import type { JSONContent } from "@tiptap/core";

import { isId } from "@/lib/task-input";

/** Lists the IDs of the task blocks in the content of a page. */
export function getTaskIds(content: JSONContent | null): string[] {
  const ids = new Set<string>();
  const visit = (node: JSONContent) => {
    if (node.type === "task" && isId(node.attrs?.id)) {
      ids.add(node.attrs.id);
    }
    node.content?.forEach(visit);
  };
  visit(content ?? {});
  return [...ids];
}
