import type { JSONContent } from "@tiptap/core";

import { mapContent } from "@/lib/editor/copy-content";

/** What a new page can start from. Its tasks only have a title. */
export type Template = {
  id: string;
  title: string;
  icon: string | null;
  content: JSONContent;
};

const text = (value: string): JSONContent[] =>
  value ? [{ type: "text", text: value }] : [];
const paragraph = (value = ""): JSONContent =>
  value ? { type: "paragraph", content: text(value) } : { type: "paragraph" };
const heading = (value: string): JSONContent => ({
  type: "heading",
  attrs: { level: 2 },
  content: text(value),
});
const task = (value: string): JSONContent => ({
  type: "task",
  attrs: { id: null, text: value },
});
const bullets = (...items: string[]): JSONContent => ({
  type: "bulletList",
  content: items.map((item) => ({
    type: "listItem",
    content: [paragraph(item)],
  })),
});
const checklist = (...items: string[]): JSONContent => ({
  type: "taskList",
  content: items.map((item) => ({
    type: "taskItem",
    attrs: { checked: false },
    content: [paragraph(item)],
  })),
});
const doc = (...content: JSONContent[]): JSONContent => ({
  type: "doc",
  content,
});

/** The templates that everyone has. */
export const BUILT_IN_TEMPLATES: Template[] = [
  {
    id: "meeting",
    title: "Meeting",
    icon: "notepad",
    content: doc(
      paragraph("Who is there, and what is it about?"),
      heading("Topics"),
      bullets("What changed since last time", "What needs a decision"),
      heading("Decisions"),
      bullets(""),
      heading("Next steps"),
      task("Send the notes to everyone"),
    ),
  },
  {
    id: "trip",
    title: "Trip",
    icon: "luggage",
    content: doc(
      paragraph("Where to, when, and with whom?"),
      heading("Before leaving"),
      task("Book the tickets"),
      task("Find a place to stay"),
      heading("Packing"),
      checklist("Passport", "Charger", "Rain jacket"),
      heading("Ideas"),
      bullets(""),
    ),
  },
  {
    id: "project",
    title: "Project",
    icon: "target",
    content: doc(
      {
        type: "callout",
        attrs: { icon: "idea" },
        content: [paragraph("How will I know that this is done?")],
      },
      heading("Next steps"),
      task("Write down the goal"),
      task("Take the first small step"),
      heading("Notes"),
      paragraph(),
      {
        type: "toggle",
        attrs: { open: true },
        content: [
          { type: "heading", attrs: { level: 2 }, content: text("Questions") },
          bullets("What could get in the way?"),
        ],
      },
    ),
  },
];

/** Whether nothing was written on a page yet. */
export const isEmptyContent = (content: JSONContent | null): boolean =>
  !content?.content?.some(
    ({ type, content }) => type !== "paragraph" || content?.length,
  );

/**
 * Turns the content of a page into that of a template: its tasks become text, and
 * its checklists start again. Tasks without a title are left out, as deleted ones.
 */
export const toTemplateContent = (
  content: JSONContent,
  /** The titles of the tasks, by the IDs of their blocks. */
  titles: ReadonlyMap<string, string>,
): JSONContent =>
  mapContent(content, (node) => {
    if (node.type === "taskItem") {
      return { ...node, attrs: { ...node.attrs, checked: false } };
    }
    if (node.type !== "task") {
      return node;
    }
    const title = node.attrs?.id
      ? titles.get(node.attrs.id)
      : node.attrs?.text.trim();
    return title ? { type: "task", attrs: { id: null, text: title } } : null;
  });

/** Fills a page from a template, whose tasks need to be created with these IDs. */
export function fromTemplateContent(content: JSONContent): {
  content: JSONContent;
  tasks: { blockId: string; title: string }[];
} {
  const tasks: { blockId: string; title: string }[] = [];
  const filled = mapContent(content, (node) => {
    if (node.type !== "task") {
      return node;
    }
    const blockId = crypto.randomUUID();
    tasks.push({ blockId, title: node.attrs!.text });
    return { type: "task", attrs: { id: blockId, text: "" } };
  });
  return { content: filled, tasks };
}
