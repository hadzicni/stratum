import {
  InputRule,
  mergeAttributes,
  Node,
  type CommandProps,
} from "@tiptap/core";
import type { Node as ProseMirrorNode, ResolvedPos } from "@tiptap/pm/model";
import {
  Plugin,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";

import { moveBlock } from "@/lib/editor/blocks/move-block";
import { isInTable } from "@/lib/editor/table";

/** What to type at the start of a line for a toggle, before a space. */
export const TOGGLE_SHORTCUT = ">>";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    toggle: {
      /** Puts the selected blocks into a toggle, the first one as its title. */
      setToggle: () => ReturnType;
      /** Takes everything out of the toggle around the cursor. */
      unsetToggle: () => ReturnType;
    };
  }
}

type Toggle = {
  pos: number;
  node: ProseMirrorNode;
  /** Which of its blocks the position is in. The first one is the title. */
  index: number;
};

/** Returns the toggles around a position, the innermost first. */
function getToggles($pos: ResolvedPos): Toggle[] {
  const toggles: Toggle[] = [];
  for (let { depth } = $pos; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (node.type.name === "toggle") {
      toggles.push({ pos: $pos.before(depth), node, index: $pos.index(depth) });
    }
  }
  return toggles;
}

/** Returns the toggle whose title the cursor is in. */
function getTitled({ selection }: EditorState): Toggle | undefined {
  const { $from, empty } = selection;
  const [toggle] = getToggles($from);
  return empty &&
    toggle?.index === 0 &&
    $from.depth > 0 &&
    $from.node(-1) === toggle.node
    ? toggle
    : undefined;
}

const isEmptyLine = (node: ProseMirrorNode | null | undefined) =>
  node?.type.name === "paragraph" && node.content.size === 0;

/** Whether everything in the toggle is hidden or there is only an empty line. */
const hasNothingInside = ({ childCount, lastChild }: ProseMirrorNode) =>
  childCount === 1 || (childCount === 2 && isEmptyLine(lastChild));

/** Folds or unfolds a toggle, which is not a step that can be undone. */
export function setOpen(tr: Transaction, pos: number, open: boolean) {
  const node = tr.doc.nodeAt(pos)!;
  const title = pos + 1;
  const inside = title + node.firstChild!.nodeSize;
  const { from, to } = tr.selection;
  tr.setNodeAttribute(pos, "open", open);
  if (!open && from < pos + node.nodeSize && to > inside) {
    tr.setSelection(TextSelection.create(tr.doc, inside - 1));
  }
  if (open && node.childCount === 1) {
    // Somewhere to write.
    tr.insert(inside, tr.doc.type.schema.nodes.paragraph.create());
  }
  return tr.setMeta("addToHistory", false);
}

function setToggle({ state, tr, dispatch }: CommandProps): boolean {
  const { $from, $to } = tr.selection;
  const range = $from.blockRange($to);
  if (!range) {
    return false;
  }
  const { nodes } = state.schema;
  const blocks = range.parent.children.slice(range.startIndex, range.endIndex);
  if (blocks.length === 1) {
    blocks.push(nodes.paragraph.create());
  }
  const { contentMatch } = nodes.toggle;
  if (!contentMatch.matchType(blocks[0].type)) {
    return false;
  }
  const toggle = nodes.toggle.create({ open: true }, blocks);
  if (
    !range.parent.canReplaceWith(range.startIndex, range.endIndex, nodes.toggle)
  ) {
    return false;
  }
  if (dispatch) {
    const { anchor, head } = tr.selection;
    tr.replaceWith(range.start, range.end, toggle);
    tr.setSelection(TextSelection.create(tr.doc, anchor + 1, head + 1));
  }
  return true;
}

function unsetToggle({ tr, dispatch }: CommandProps): boolean {
  const [toggle] = getToggles(tr.selection.$from);
  if (!toggle) {
    return false;
  }
  if (dispatch) {
    const { pos, node } = toggle;
    const { anchor, head } = tr.selection;
    const blocks = hasNothingInside(node)
      ? [node.firstChild!]
      : [...node.children];
    tr.replaceWith(pos, pos + node.nodeSize, blocks);
    const at = (place: number) => tr.doc.resolve(Math.max(0, place - 1));
    tr.setSelection(TextSelection.between(at(anchor), at(head)));
  }
  return true;
}

/** Goes on after the title: inside of an open toggle, or in the next one. */
function enterTitle({ state, tr, commands }: CommandProps): boolean {
  const toggle = getTitled(state);
  if (!toggle) {
    return false;
  }
  const { pos, node } = toggle;
  const { $from } = tr.selection;
  if ($from.parent.content.size === 0) {
    return commands.unsetToggle();
  }
  const atEnd = $from.parentOffset === $from.parent.content.size;
  if (node.attrs.open) {
    if (!atEnd || node.childCount === 1 || !isEmptyLine(node.child(1))) {
      return false;
    }
    tr.setSelection(TextSelection.create(tr.doc, $from.after() + 1));
    return true;
  }
  const { nodes } = state.schema;
  const next = nodes.toggle.create({ open: true }, [
    nodes.paragraph.create(
      null,
      $from.parentOffset > 0
        ? $from.parent.content.cut($from.parentOffset)
        : null,
    ),
    nodes.paragraph.create(),
  ]);
  if ($from.parentOffset === 0) {
    tr.insert(pos, next);
    tr.setSelection(TextSelection.create(tr.doc, pos + 2));
  } else {
    tr.insert(pos + node.nodeSize, next);
    tr.delete($from.pos, $from.end());
    tr.setSelection(
      TextSelection.create(tr.doc, tr.mapping.map(pos + node.nodeSize, -1) + 2),
    );
  }
  tr.scrollIntoView();
  return true;
}

/** Leaves the toggle from an empty last line. */
function leave({ state, commands }: CommandProps): boolean {
  const { empty, $from } = state.selection;
  const [toggle] = getToggles($from);
  return (
    empty &&
    toggle !== undefined &&
    toggle.index > 0 &&
    toggle.index === toggle.node.childCount - 1 &&
    $from.node(-1) === toggle.node &&
    isEmptyLine($from.parent) &&
    commands.lift("toggle")
  );
}

/** What Enter does in a toggle, or false where it is as usual. */
export const pressEnter = (props: CommandProps): boolean =>
  enterTitle(props) || leave(props);

/** Moves the line of the cursor into the open toggle before it, or out of one. */
export function moveIntoToggle(
  state: EditorState,
  direction: "in" | "out",
): Transaction | null {
  const { $from, $to } = state.selection;
  if (!$from.sameParent($to) || !$from.parent.isTextblock) {
    return null;
  }
  const start = $from.before();
  const $start = state.doc.resolve(start);
  if (direction === "out") {
    return $start.parent.type.name === "toggle" && $start.index() > 0
      ? keepCursor(state, start, $start.after())
      : null;
  }
  const before = $start.nodeBefore;
  return before?.type.name === "toggle" && before.attrs.open
    ? keepCursor(state, start, start - 1)
    : null;
}

function keepCursor(state: EditorState, from: number, to: number) {
  const { $from } = state.selection;
  const tr = moveBlock(state, from, to);
  return (
    tr &&
    tr.setSelection(
      TextSelection.create(
        tr.doc,
        tr.selection.$from.start() + $from.parentOffset,
      ),
    )
  );
}

/** Unfolds the toggles that the cursor ended up in, so that it is never hidden. */
export function reveal(state: EditorState): Transaction | null {
  const hidden = [state.selection.$anchor, state.selection.$head]
    .flatMap(getToggles)
    .filter(({ node, index }) => !node.attrs.open && index > 0);
  if (hidden.length === 0) {
    return null;
  }
  const { tr } = state;
  hidden.forEach(({ pos }) => tr.setNodeAttribute(pos, "open", true));
  return tr.setMeta("addToHistory", false);
}

/** A title that folds and unfolds the blocks below it. */
export const Toggle = Node.create({
  name: "toggle",
  group: "block",
  content: "(paragraph | heading) block*",
  defining: true,
  addAttributes() {
    return {
      open: {
        default: true,
        parseHTML: (element) =>
          element.hasAttribute("open") || element.hasAttribute("data-open"),
        renderHTML: ({ open }) => (open ? { "data-open": "" } : {}),
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "div[data-toggle]",
        contentElement: "[data-toggle-content]",
        // Other sites use the attribute for something else.
        getAttrs: (element) =>
          element.querySelector("[data-toggle-content]") ? null : false,
      },
      { tag: "details" },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-toggle": "" }),
      ["div", { "data-toggle-content": "" }, 0],
    ];
  },
  addCommands: () => ({
    setToggle: () => setToggle,
    unsetToggle: () => unsetToggle,
  }),
  addInputRules() {
    return [
      new InputRule({
        find: /^>>\s$/,
        handler: ({ state, range, chain }) => {
          if (isInTable(state.selection.$from)) {
            return null;
          }
          chain().deleteRange(range).setToggle().run();
        },
      }),
    ];
  },
  addKeyboardShortcuts() {
    const { editor } = this;
    const move = (direction: "in" | "out") => () => {
      const tr = moveIntoToggle(editor.state, direction);
      if (tr) {
        editor.view.dispatch(tr);
      }
      return tr !== null;
    };
    return {
      Enter: () => editor.commands.command(pressEnter),
      Backspace: () => {
        const { state, commands } = editor;
        return (
          getTitled(state) !== undefined &&
          state.selection.$from.parentOffset === 0 &&
          commands.unsetToggle()
        );
      },
      // What is hidden is shown before it is joined to the title.
      Delete: () => {
        const { state, view } = editor;
        const toggle = getTitled(state);
        const { parent, parentOffset } = state.selection.$from;
        if (
          !toggle ||
          toggle.node.attrs.open ||
          parentOffset < parent.content.size
        ) {
          return false;
        }
        view.dispatch(setOpen(state.tr, toggle.pos, true));
        return true;
      },
      "Mod-Enter": () => {
        const { state, view } = editor;
        const [toggle] = getToggles(state.selection.$from);
        if (!toggle) {
          return false;
        }
        view.dispatch(setOpen(state.tr, toggle.pos, !toggle.node.attrs.open));
        return true;
      },
      Tab: move("in"),
      "Shift-Tab": move("out"),
    };
  },
  addProseMirrorPlugins: () => [
    new Plugin({
      appendTransaction: (transactions, _, state) =>
        // Not when a version from somewhere else is shown.
        transactions.some((tr) => tr.getMeta("preventUpdate"))
          ? null
          : reveal(state),
    }),
  ],
  addNodeView() {
    return ({ editor, node, getPos }) => {
      let current = node;
      const dom = document.createElement("div");
      dom.dataset.toggle = "";
      const button = document.createElement("button");
      button.type = "button";
      button.contentEditable = "false";
      button.dataset.toggleButton = "";
      const contentDOM = document.createElement("div");
      contentDOM.dataset.toggleContent = "";
      dom.append(button, contentDOM);

      const show = () => {
        const { open } = current.attrs;
        dom.toggleAttribute("data-open", open);
        button.ariaExpanded = String(open);
        button.ariaLabel = open ? "Fold" : "Unfold";
      };
      show();

      // Keeps the cursor in the text.
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () => {
        const pos = getPos();
        if (pos !== undefined && editor.isEditable) {
          const { state, view } = editor;
          view.dispatch(setOpen(state.tr, pos, !current.attrs.open));
        }
      });
      return {
        dom,
        contentDOM,
        update(next) {
          if (next.type !== current.type) {
            return false;
          }
          current = next;
          show();
          return true;
        },
        stopEvent: ({ target }) => target === button,
        ignoreMutation: (mutation) =>
          mutation.type !== "selection" &&
          !contentDOM.contains(mutation.target),
      };
    };
  },
});
