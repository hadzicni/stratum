import type { ChainedCommands, CommandProps, Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import {
  CalendarCheckIcon,
  CodeIcon,
  Columns2Icon,
  Columns3Icon,
  FileSymlinkIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ImageIcon,
  LightbulbIcon,
  ListChecksIcon,
  ListCollapseIcon,
  ListIcon,
  ListOrderedIcon,
  MinusIcon,
  PaperclipIcon,
  PilcrowIcon,
  TableIcon,
  TableOfContentsIcon,
  TextQuoteIcon,
  type LucideIcon,
} from "lucide-react";

import { chooseFiles } from "@/lib/editor/blocks/file-blocks";
import { setColumns } from "@/lib/editor/columns";
import { LINK_OPENING } from "@/lib/editor/menus/link-menu";
import { TOGGLE_SHORTCUT } from "@/lib/editor/toggle";
import { MAX_TITLE_LENGTH } from "@/lib/tasks/task-input";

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
 * Takes the current block out of lists and quotes, so that a list item does not
 * end up as a heading within the list. A box around it stays.
 */
function leaveLists({ commands, tr }: CommandProps): boolean {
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
  return true;
}

/** Turns the current block into plain text first. */
function leaveBlock(props: CommandProps): boolean {
  if (!leaveLists(props)) {
    return false;
  }
  const { doc, selection } = props.tr;
  let isPlain = true;
  doc.nodesBetween(selection.from, selection.to, (node) => {
    isPlain &&= !node.isTextblock || node.type.name === "paragraph";
  });
  // Where there is nothing to change, the command would tear apart the box around it.
  return isPlain || props.commands.setParagraph();
}

const isToggleTitle = ({ tr }: CommandProps): boolean => {
  const { $from } = tr.selection;
  return (
    $from.depth > 1 &&
    $from.node(-1).type.name === "toggle" &&
    $from.index(-1) === 0
  );
};

/** The same for what cannot be the title of a toggle, which opens up then. */
const leaveTitle = (props: CommandProps): boolean =>
  leaveBlock(props) && (!isToggleTitle(props) || props.commands.unsetToggle());

/** Folds what follows under the current line, which stays a heading. */
function setToggle(props: CommandProps): boolean {
  const { commands, tr } = props;
  if (isToggleTitle(props)) {
    return commands.unsetToggle();
  }
  const leave =
    tr.selection.$from.parent.type.name === "heading" ? leaveLists : leaveBlock;
  return leave(props) && commands.setToggle();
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

const columns = (count: number, icon: LucideIcon): BlockType => ({
  id: `columns${count}`,
  name: `${count} columns`,
  group: "Blocks",
  icon,
  keywords: "side by side next to layout split",
  apply: (chain) => chain.command(leaveTitle).command(setColumns(count)),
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
    apply: (chain) => chain.command(leaveTitle).setBlockquote(),
  },
  {
    id: "task",
    name: "Task",
    group: "Tasks and lists",
    icon: CalendarCheckIcon,
    keywords: "todo to-do due date today upcoming",
    isActive: (editor) => editor.isActive("task"),
    apply: (chain) => chain.command(leaveTitle).command(setTask),
  },
  {
    id: "checklist",
    name: "Checklist",
    group: "Tasks and lists",
    icon: ListChecksIcon,
    keywords: "todo check box",
    shortcut: "[]",
    isActive: (editor) => editor.isActive("taskList"),
    apply: (chain) => chain.command(leaveTitle).toggleTaskList(),
  },
  {
    id: "bulletList",
    name: "Bulleted list",
    group: "Tasks and lists",
    icon: ListIcon,
    keywords: "unordered ul points",
    shortcut: "-",
    isActive: (editor) => editor.isActive("bulletList"),
    apply: (chain) => chain.command(leaveTitle).toggleBulletList(),
  },
  {
    id: "orderedList",
    name: "Numbered list",
    group: "Tasks and lists",
    icon: ListOrderedIcon,
    keywords: "ordered ol",
    shortcut: "1.",
    isActive: (editor) => editor.isActive("orderedList"),
    apply: (chain) => chain.command(leaveTitle).toggleOrderedList(),
  },
  {
    id: "toggle",
    name: "Toggle",
    group: "Blocks",
    icon: ListCollapseIcon,
    keywords: "fold unfold collapse details hide section",
    shortcut: TOGGLE_SHORTCUT,
    isActive: (editor) => editor.isActive("toggle"),
    apply: (chain) => chain.command(setToggle),
  },
  {
    id: "callout",
    name: "Callout",
    group: "Blocks",
    icon: LightbulbIcon,
    keywords: "note info hint box warning tip",
    isActive: (editor) => editor.isActive("callout"),
    apply: (chain) => chain.command(leaveTitle).setCallout(),
  },
  {
    id: "image",
    name: "Image",
    group: "Blocks",
    icon: ImageIcon,
    keywords: "picture photo screenshot upload",
    apply: (chain) => chain.command(chooseFiles("image")),
  },
  {
    id: "file",
    name: "File",
    group: "Blocks",
    icon: PaperclipIcon,
    keywords: "attachment document pdf upload",
    apply: (chain) => chain.command(chooseFiles("file")),
  },
  {
    id: "table",
    name: "Table",
    group: "Blocks",
    icon: TableIcon,
    keywords: "grid rows columns cells spreadsheet",
    apply: (chain) =>
      chain
        .command(leaveTitle)
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
  },
  columns(2, Columns2Icon),
  columns(3, Columns3Icon),
  {
    id: "contents",
    name: "Contents",
    group: "Blocks",
    icon: TableOfContentsIcon,
    keywords: "table of contents toc outline headings",
    apply: (chain) =>
      chain
        .command(leaveTitle)
        // With a line to go on in.
        .insertContent([{ type: "contents" }, { type: "paragraph" }]),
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
    apply: (chain) => chain.command(leaveTitle).setCodeBlock(),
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
