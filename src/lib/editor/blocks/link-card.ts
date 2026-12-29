import { Node, type Command } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { Selection } from "@tiptap/pm/state";

import { isAlt, toAlt } from "@/lib/editor/blocks/file-attributes";
import { findBlockPlace } from "@/lib/editor/blocks/file-blocks";
import { isSafeLink } from "@/lib/editor/links";

/** Whether an address can be shown as a card, which an email address cannot. */
export const isWebLink = (href: unknown): href is string =>
  isSafeLink(href) && /^https?:/i.test(href);

/** The title is null until the site has been asked for it, and empty if it has none. */
export const isCardTitle = (value: unknown) => value === null || isAlt(value);

/** What stands for a site: its address without what every one has. */
export const toShortAddress = (href: string) =>
  href.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

/** A link with what its site says about itself. */
export const LinkCard = Node.create({
  name: "linkCard",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      href: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-link-card"),
        renderHTML: ({ href }) => ({ "data-link-card": href }),
      },
      title: {
        default: null,
        parseHTML: (element) => {
          const title = element.getAttribute("data-title");
          return title === null ? null : toAlt(title);
        },
        renderHTML: ({ title }) =>
          title === null ? {} : { "data-title": title },
      },
      description: {
        default: "",
        parseHTML: (element) =>
          toAlt(element.getAttribute("data-description") ?? ""),
        renderHTML: ({ description }) =>
          description ? { "data-description": description } : {},
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "div[data-link-card]",
        getAttrs: (element) =>
          isWebLink(element.getAttribute("data-link-card")) ? null : false,
      },
    ];
  },
  renderHTML: ({ node: { attrs }, HTMLAttributes }) => [
    "div",
    HTMLAttributes,
    ["a", { href: attrs.href }, attrs.title || attrs.href],
  ],
});

/** Finds the link at the cursor, and whether its line has nothing else. */
function findLink({ selection, schema }: EditorState) {
  const { $from } = selection;
  const { linkCard } = schema.nodes;
  const link = $from.marks().find(({ type }) => type.name === "link");
  if (!linkCard || !link || !isWebLink(link.attrs.href)) {
    return null;
  }
  const { parent, depth } = $from;
  const index = $from.index(depth - 1);
  const alone =
    parent.type.name === "paragraph" &&
    parent.children.every(
      (node) => link.isInSet(node.marks) || !node.textContent.trim(),
    ) &&
    $from.node(depth - 1).canReplaceWith(index, index + 1, linkCard);
  return { href: link.attrs.href, alone };
}

/** Shows the link at the cursor as a card: in place of its line, or below that. */
export const showAsCard: Command = ({ state, tr, dispatch }) => {
  const link = findLink(state);
  if (!link) {
    return false;
  }
  const { $from } = state.selection;
  const { linkCard } = state.schema.nodes;
  const card = linkCard.create({ href: link.href });
  const start = link.alone
    ? $from.before()
    : findBlockPlace(tr.doc, $from.pos, linkCard);
  if (dispatch) {
    tr.replaceWith(start, link.alone ? $from.after() : start, card);
    const end = start + card.nodeSize;
    // Otherwise the card would be selected, and what the user types next replace it.
    if (!tr.doc.resolve(end).nodeAfter) {
      tr.insert(end, state.schema.nodes.paragraph.create());
    }
    tr.setSelection(Selection.near(tr.doc.resolve(end)));
  }
  return true;
};

/** Makes a line of text with the link of the card at a position. */
export function showAsLink(state: EditorState, pos: number) {
  const { href, title } = state.doc.nodeAt(pos)!.attrs;
  const { paragraph } = state.schema.nodes;
  const link = state.schema.marks.link.create({ href });
  return state.tr.replaceWith(
    pos,
    pos + 1,
    paragraph.create(null, state.schema.text(title || href, [link])),
  );
}
