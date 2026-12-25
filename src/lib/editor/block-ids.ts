import type { JSONContent } from "@tiptap/core";

import { isId } from "@/lib/tasks/task-input";

/** Lists the IDs that the nodes of a type have in the content of a page. */
const getIds = (type: string) => (content: JSONContent | null) => {
  const ids = new Set<string>();
  const visit = (node: JSONContent) => {
    if (node.type === type && isId(node.attrs?.id)) {
      ids.add(node.attrs.id);
    }
    node.content?.forEach(visit);
  };
  visit(content ?? {});
  return [...ids];
};

/** The IDs of the task blocks, which are not those of the tasks. */
export const getTaskIds = getIds("task");

/** The IDs of the images and files. */
export const getFileIds = (content: JSONContent | null) => [
  ...getIds("image")(content),
  ...getIds("file")(content),
];

/** The IDs of the tasks that a page links to. */
export const getLinkedTaskIds = getIds("taskMention");

/** The IDs of the pages that a page links to. */
export const getLinkedPageIds = getIds("pageMention");
