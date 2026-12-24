import {
  InputRule,
  mergeAttributes,
  Node,
  type Extensions,
} from "@tiptap/core";
import { CodeBlock } from "@tiptap/extension-code-block";
import { Heading } from "@tiptap/extension-heading";
import { HorizontalRule } from "@tiptap/extension-horizontal-rule";
import { Link } from "@tiptap/extension-link";
import { OrderedList, TaskItem, TaskList } from "@tiptap/extension-list";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { StarterKit } from "@tiptap/starter-kit";

import { getLanguageName } from "@/lib/editor/languages";
import { isSafeLink, parseLink } from "@/lib/editor/links";
import { isInTable, tableExtensions } from "@/lib/editor/table";
import { Toggle } from "@/lib/editor/toggle";
import { parseEmoji } from "@/lib/page-input";
import { isId, MAX_TITLE_LENGTH } from "@/lib/task-input";

export const HEADING_LEVELS = [1, 2, 3] as const;
export const CALLOUT_ICON = "💡";
export const MAX_LIST_START = 1_000_000;

// What other sites put into the clipboard may not fit. The server would refuse it, and
// with it the whole page, so it is dropped or changed here.

const parseTitle = (element: HTMLElement): string =>
  [...element.textContent.trim()].slice(0, MAX_TITLE_LENGTH).join("");

/** Headings start at h2, because the title of the page is its h1. */
const PageHeading = Heading.extend({
  parseHTML() {
    return [
      ...HEADING_LEVELS.map((level) => ({
        tag: `[data-heading="${level}"]`,
        attrs: { level },
        priority: 60,
      })),
      ...[1, 2, 3, 4, 5, 6].map((level) => ({
        tag: `h${level}`,
        attrs: { level: Math.min(level, 3) },
      })),
    ];
  },
  renderHTML({ node }) {
    const { level } = node.attrs;
    return [`h${level + 1}`, { "data-heading": level }, 0];
  },
});

/** A numbered list, which a long number before a dot does not start. */
const NumberedList = OrderedList.extend({
  addAttributes() {
    return {
      start: {
        default: 1,
        parseHTML: (element) => {
          const start = Number(element.getAttribute("start") ?? 1);
          return Number.isInteger(start) &&
            start >= 0 &&
            start <= MAX_LIST_START
            ? start
            : 1;
        },
      },
      type: {
        default: null,
        parseHTML: (element) =>
          /^[1aAiI]$/.exec(element.getAttribute("type") ?? "")?.[0] ?? null,
      },
    };
  },
  addInputRules() {
    return (this.parent?.() ?? []).map(
      ({ find, handler }) =>
        new InputRule({
          find,
          handler: (props) =>
            Number(props.match[1]) > MAX_LIST_START ? null : handler(props),
        }),
    );
  },
});

/** Code that shows the name of its language. */
const Code = CodeBlock.extend({
  addAttributes() {
    return {
      language: {
        default: null,
        // Some add more behind the name, such as "rust,ignore".
        parseHTML: (element) =>
          /(?:^|\s)language-([\w#+.-]{1,40})/.exec(
            element.firstElementChild?.className ?? "",
          )?.[1] ?? null,
        rendered: false,
      },
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const { language } = node.attrs;
    return [
      "pre",
      mergeAttributes(HTMLAttributes, {
        "data-language": getLanguageName(language),
      }),
      ["code", { class: language && `language-${language}` }, 0],
    ];
  },
});

/** A divider, which "---" does not add in a cell, since it would split the table. */
const Divider = HorizontalRule.extend({
  addInputRules() {
    return (this.parent?.() ?? []).map(
      ({ find, handler }) =>
        new InputRule({
          find,
          handler: (props) =>
            isInTable(props.state.selection.$from) ? null : handler(props),
        }),
    );
  },
});

/** A link that only stores its address. */
const PageLink = Link.extend({
  addAttributes() {
    return { href: { default: null } };
  },
  parseHTML() {
    return [
      {
        tag: "a[href]",
        getAttrs: (element) =>
          isSafeLink(element.getAttribute("href")) ? null : false,
      },
    ];
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: { setCallout: () => ReturnType };
  }
}

/** A box that sets a note apart from the text around it. */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      icon: {
        default: CALLOUT_ICON,
        parseHTML: (element) =>
          parseEmoji(element.getAttribute("data-icon")) ?? CALLOUT_ICON,
        rendered: false,
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "div[data-callout]",
        contentElement: "[data-callout-content]",
        // Other sites use the attribute for something else.
        getAttrs: (element) =>
          element.querySelector("[data-callout-content]") ? null : false,
      },
    ];
  },
  renderHTML({ node, HTMLAttributes }) {
    const { icon } = node.attrs;
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-callout": "",
        "data-icon": icon,
      }),
      [
        "button",
        {
          type: "button",
          contenteditable: "false",
          "data-callout-icon": "",
          "aria-label": `Change icon ${icon}`,
        },
        icon,
      ],
      ["div", { "data-callout-content": "" }, 0],
    ];
  },
  addCommands() {
    return {
      setCallout:
        () =>
        ({ commands }) =>
          commands.wrapIn(this.name),
    };
  },
  addKeyboardShortcuts() {
    return {
      // Leaves the box from an empty last line, or from its start.
      Enter: ({ editor }) => {
        const { empty, $from } = editor.state.selection;
        if (
          !empty ||
          $from.depth < 2 ||
          $from.node(-1).type !== this.type ||
          $from.parent.content.size > 0 ||
          $from.index(-1) !== $from.node(-1).childCount - 1
        ) {
          return false;
        }
        return editor.commands.lift(this.name);
      },
      Backspace: ({ editor }) => {
        const { empty, $from } = editor.state.selection;
        if (
          !empty ||
          $from.depth < 2 ||
          $from.parentOffset > 0 ||
          $from.node(-1).type !== this.type ||
          $from.index(-1) > 0
        ) {
          return false;
        }
        return editor.commands.lift(this.name);
      },
    };
  },
});

/**
 * A task that also appears in the views for tasks. The block only knows the ID
 * of the task, or the text of a new one that was not added yet.
 */
export const TaskBlock = Node.create({
  name: "task",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-task") || null,
        renderHTML: ({ id }) => ({ "data-task": id ?? "" }),
      },
      text: {
        default: "",
        parseHTML: parseTitle,
        rendered: false,
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "div[data-task]",
        getAttrs: (element) => {
          const id = element.getAttribute("data-task");
          return !id || isId(id) ? null : false;
        },
      },
    ];
  },
  renderHTML({ node, HTMLAttributes }) {
    return ["div", HTMLAttributes, node.attrs.text];
  },
});

/**
 * A link within a text to something with a name of its own. It keeps the name it
 * had, which is only shown when what it links to is gone.
 */
const createMention = (name: string, attribute: string) =>
  Node.create({
    name,
    group: "inline",
    inline: true,
    atom: true,
    addAttributes() {
      return {
        id: {
          default: null,
          parseHTML: (element) => element.getAttribute(attribute),
          renderHTML: ({ id }) => ({ [attribute]: id }),
        },
        title: {
          default: "",
          parseHTML: parseTitle,
          rendered: false,
        },
      };
    },
    parseHTML() {
      return [
        {
          tag: `span[${attribute}]`,
          getAttrs: (element) =>
            isId(element.getAttribute(attribute)) ? null : false,
        },
      ];
    },
    renderHTML({ node, HTMLAttributes }) {
      return ["span", HTMLAttributes, node.attrs.title];
    },
    renderText: ({ node }) => node.attrs.title,
    extendNodeSchema(extension) {
      return extension.name === name
        ? { leafText: (node: ProseMirrorNode) => node.attrs.title }
        : {};
    },
  });

/** A link to another page of the user. */
export const PageMention = createMention("pageMention", "data-page");

/** A link to a task that exists, which also may be in another page. */
export const TaskMention = createMention("taskMention", "data-linked-task");

/**
 * Everything a page can contain. The editor and the check on the server share
 * it, so that they always agree on what is valid.
 */
export const contentExtensions: Extensions = [
  StarterKit.configure({
    codeBlock: false,
    heading: false,
    horizontalRule: false,
    link: false,
    orderedList: false,
    // Looks like a link, which it is not.
    underline: false,
    dropcursor: false,
  }),
  PageHeading.configure({ levels: [...HEADING_LEVELS] }),
  NumberedList,
  Code,
  Divider,
  PageLink.configure({
    openOnClick: false,
    defaultProtocol: "https",
    // Also sees addresses without a scheme, which then get "https".
    isAllowedUri: (url) => parseLink(url) !== null,
    HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Callout,
  Toggle,
  ...tableExtensions,
  TaskBlock,
  PageMention,
  TaskMention,
];
