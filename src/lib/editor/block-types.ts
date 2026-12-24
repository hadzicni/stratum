import type { ChainedCommands, CommandProps, Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import {
  CalendarCheckIcon,
  CodeIcon,
  FileSymlinkIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  LightbulbIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  MinusIcon,
  PilcrowIcon,
  TextQuoteIcon,
  type LucideIcon,
} from "lucide-react";

import { LINK_OPENING } from "@/lib/editor/link-menu";
import { MAX_TITLE_LENGTH } from "@/lib/task-input";

export type BlockType = {
  id: string;
  name: string;
  /** What the menus list it under. */
  group: "Text" | "Tasks and lists" | "Blocks";
  icon: LucideIcon;
  /** Other words to find it by. */
  keywords: string;
  /** What to type at the start of a line instead. */
  shortcut?: string;
  isActive?: (editor: Editor) => boolean;
  apply: (chain: ChainedCommands) => ChainedCommands;
};

/**
 * Turns the current block into plain text first, so that a list item does not
 * end up as a heading within the list. A box around it stays.
 */
function leaveBlock({ commands, tr }: CommandProps): boolean {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const { $from } = tr.selection;
    const around = $from.depth > 1 ? $from.node(-1).type.name : "";
    if (around === "listItem" || around === "taskItem") {
      if (!commands.liftListItem(around)) {
        return false;
      }
    } else if (around === "blockquote") {
      if (!commands.lift(around)) {
        return false;
      }
    } else {
      break;
    }
  }
  return commands.setParagraph();
}

/** Puts a new task in the place of the current line and takes its text along. */
function setTask({ tr, state }: CommandProps): boolean {
  const { $from } = tr.selection;
  const pos = $from.before();
  const text = [...$from.parent.textContent.trim()]
    .slice(0, MAX_TITLE_LENGTH / 2)
    .join("");
  tr.replaceWith(pos, $from.after(), state.schema.nodes.task.create({ text }));
  tr.setSelection(NodeSelection.create(tr.doc, pos));
  return true;
}

const heading = (
  level: 1 | 2 | 3,
  icon: LucideIcon,
  keywords: string,
): BlockType => ({
  id: `heading${level}`,
  name: `Heading ${level}`,
  group: "Text",
  icon,
  keywords: `title h${level} ${keywords}`,
  shortcut: "#".repeat(level),
  isActive: (editor) => editor.isActive("heading", { level }),
  apply: (chain) => chain.command(leaveBlock).setHeading({ level }),
});

/** The blocks to choose from, group by group, as the menus show them. */
export const BLOCK_TYPES: BlockType[] = [
  {
    id: "text",
    name: "Text",
    group: "Text",
    icon: PilcrowIcon,
    keywords: "paragraph plain",
    isActive: (editor) =>
      editor.isActive("paragraph") &&
      !["bulletList", "orderedList", "taskList", "blockquote"].some((name) =>
        editor.isActive(name),
      ),
    apply: (chain) => chain.command(leaveBlock),
  },
  heading(1, Heading1Icon, "large"),
  heading(2, Heading2Icon, "medium"),
  heading(3, Heading3Icon, "small"),
  {
    id: "quote",
    name: "Quote",
    group: "Text",
    icon: TextQuoteIcon,
    keywords: "blockquote citation",
    shortcut: ">",
    isActive: (editor) => editor.isActive("blockquote"),
    apply: (chain) => chain.command(leaveBlock).setBlockquote(),
  },
  {
    id: "task",
    name: "Task",
    group: "Tasks and lists",
    icon: CalendarCheckIcon,
    keywords: "todo to-do due date today upcoming",
    isActive: (editor) => editor.isActive("task"),
    apply: (chain) => chain.command(leaveBlock).command(setTask),
  },
  {
    id: "checklist",
    name: "Checklist",
    group: "Tasks and lists",
    icon: ListChecksIcon,
    keywords: "todo check box",
    shortcut: "[]",
    isActive: (editor) => editor.isActive("taskList"),
    apply: (chain) => chain.command(leaveBlock).toggleTaskList(),
  },
  {
    id: "bulletList",
    name: "Bulleted list",
    group: "Tasks and lists",
    icon: ListIcon,
    keywords: "unordered ul points",
    shortcut: "-",
    isActive: (editor) => editor.isActive("bulletList"),
    apply: (chain) => chain.command(leaveBlock).toggleBulletList(),
  },
  {
    id: "orderedList",
    name: "Numbered list",
    group: "Tasks and lists",
    icon: ListOrderedIcon,
    keywords: "ordered ol",
    shortcut: "1.",
    isActive: (editor) => editor.isActive("orderedList"),
    apply: (chain) => chain.command(leaveBlock).toggleOrderedList(),
  },
  {
    id: "callout",
    name: "Callout",
    group: "Blocks",
    icon: LightbulbIcon,
    keywords: "note info hint box warning tip",
    isActive: (editor) => editor.isActive("callout"),
    apply: (chain) => chain.command(leaveBlock).setCallout(),
  },
  {
    id: "pageLink",
    name: "Link to a page or task",
    group: "Blocks",
    icon: FileSymlinkIcon,
    keywords: "mention reference wiki",
    shortcut: LINK_OPENING,
    // Goes on in the menu that this opens.
    apply: (chain) => chain.insertContent(LINK_OPENING),
  },
  {
    id: "code",
    name: "Code",
    group: "Blocks",
    icon: CodeIcon,
    keywords: "codeblock pre snippet",
    shortcut: "```",
    isActive: (editor) => editor.isActive("codeBlock"),
    apply: (chain) => chain.command(leaveBlock).setCodeBlock(),
  },
  {
    id: "divider",
    name: "Divider",
    group: "Blocks",
    icon: MinusIcon,
    keywords: "line separator horizontal rule hr",
    shortcut: "---",
    apply: (chain) => chain.setHorizontalRule(),
  },
];

/** The blocks that a block with text can turn into. */
export const TEXT_BLOCK_TYPES = BLOCK_TYPES.filter(({ isActive }) => isActive);

/** Finds blocks by the start of the words in their name and keywords. */
export function findBlockTypes(query: string): BlockType[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text: string) => {
    const candidates = text.toLowerCase().split(" ");
    return words.every((word) =>
      candidates.some((candidate) => candidate.startsWith(word)),
    );
  };
  const byName = BLOCK_TYPES.filter(({ name }) => matches(name));
  return [
    ...byName,
    ...BLOCK_TYPES.filter(
      (type) =>
        !byName.includes(type) && matches(`${type.name} ${type.keywords}`),
    ),
  ];
}
