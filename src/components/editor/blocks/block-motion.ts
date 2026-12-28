import { Extension, type Editor } from "@tiptap/core";
import { Mapping } from "@tiptap/pm/transform";
import type { Transaction } from "@tiptap/pm/state";

import { getColumnElement } from "@/components/editor/blocks/drag";
import { getBlocks, type Block } from "@/lib/editor/blocks/move-block";
import { pairBlocks } from "@/lib/editor/blocks/pair-blocks";
import { getTiming } from "@/lib/motion/motion";

type Point = { x: number; y: number };

/** Where a block was let go of, in the window, if it did not start at its place. */
const DROPPED_AT = "droppedAt";

/** What blocks are doing. A new change starts from what is seen. */
const motions = new WeakMap<HTMLElement, Animation>();

const getElement = (editor: Editor, { pos }: Block) => {
  const element = editor.view.nodeDOM(pos);
  return element instanceof HTMLElement ? element : undefined;
};

/** Where an element is on the page, no matter how far that is scrolled. */
function getPlace(editor: Editor, element: HTMLElement): Point {
  const page = editor.view.dom.getBoundingClientRect();
  const { left, top } = element.getBoundingClientRect();
  return { x: left - page.left, y: top - page.top };
}

const isNear = (element: HTMLElement) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > -window.innerHeight && top < 2 * window.innerHeight;
};

function start(element: HTMLElement, frames: Keyframe[], timing: object) {
  motions.set(element, element.animate(frames, timing));
}

/** Lets blocks slide from where they were to where they are after a change. */
function showChange(
  editor: Editor,
  before: Block[],
  places: Map<number, Point>,
  transactions: Transaction[],
) {
  const { doc, selection } = editor.state;
  const travel = getTiming("travel");
  const calm = getTiming("calm");
  const after = getBlocks(doc);
  const mapping = new Mapping(transactions.flatMap((tr) => tr.mapping.maps));
  const pairs = pairBlocks(before, after, (pos) => mapping.map(pos));
  const stayed =
    before.length === after.length &&
    after.every(
      ({ pos }, index) => pairs.before.get(pos) === before[index].pos,
    );
  if (!travel || !calm || stayed) {
    return;
  }

  const shown = after.flatMap((block) => {
    const element = getElement(editor, block);
    motions.get(element!)?.cancel();
    return element ? { ...block, element } : [];
  });
  const page = editor.view.dom.getBoundingClientRect();
  const droppedAt: Point | undefined = transactions[0].getMeta(DROPPED_AT);
  const slides = shown
    .filter(({ element }) => isNear(element))
    .map((block) => {
      const old = pairs.before.get(block.pos);
      const moved = pairs.moved.has(block.pos);
      const now = getPlace(editor, block.element);
      const from =
        moved && droppedAt
          ? { x: droppedAt.x - page.left, y: droppedAt.y - page.top }
          : old !== undefined
            ? places.get(old)
            : undefined;
      return {
        ...block,
        moved,
        way: from && { x: from.x - now.x, y: from.y - now.y },
      };
    });

  for (const { element, pos, node, way, moved } of slides) {
    const outer = slides.findLast(
      (other) =>
        other.pos < pos &&
        pos + node.nodeSize < other.pos + other.node.nodeSize,
    );
    if (!way) {
      // Not where the user is typing, and not twice.
      const typing =
        pos <= selection.head && selection.head <= pos + node.nodeSize;
      if (!typing && (!outer || outer.way)) {
        start(
          element,
          [{ opacity: 0, transform: "translateY(-0.25rem)" }, {}],
          { ...calm, delay: 60, fill: "backwards" },
        );
      }
      continue;
    }
    // An item takes along the items inside it.
    const x = way.x - (outer?.way?.x ?? 0);
    const y = way.y - (outer?.way?.y ?? 0);
    if (Math.hypot(x, y) < 1) {
      continue;
    }
    // What was moved passes over the others.
    const lifted = moved && {
      position: "relative",
      zIndex: 1,
      background: "var(--background)",
      borderRadius: "0.25rem",
    };
    const shadow = (color: string) =>
      `0 0 0 0.375rem var(--background), ${color}`;
    start(
      element,
      [
        {
          ...lifted,
          ...(moved && { boxShadow: shadow("var(--raised)") }),
          transform: `translate(${x}px, ${y}px)`,
        },
        {
          ...lifted,
          ...(moved && { boxShadow: shadow("0 0 0 0 transparent") }),
          transform: "none",
        },
      ],
      moved ? travel : calm,
    );
  }
}

/** Shows how blocks change places, and makes room for new ones. */
export const BlockMotion = Extension.create<
  object,
  { before: Block[]; places: Map<number, Point> }
>({
  name: "blockMotion",
  addStorage: () => ({ before: [], places: new Map() }),
  onBeforeCreate() {
    this.editor.on("beforeTransaction", ({ editor, transaction }) => {
      const { storage } = this;
      storage.places.clear();
      if (!transaction.docChanged) {
        return;
      }
      storage.before = getBlocks(editor.state.doc);
      for (const block of storage.before) {
        const element = getElement(editor, block);
        if (element) {
          storage.places.set(block.pos, getPlace(editor, element));
        }
      }
    });
  },
  onTransaction({ editor, transaction, appendedTransactions }) {
    if (transaction.docChanged) {
      const { before, places } = this.storage;
      showChange(editor, before, places, [
        transaction,
        ...appendedTransactions,
      ]);
    }
  },
});

/** Remembers where a block was let go of, so that it settles from there. */
export const setDroppedAt = (tr: Transaction, copy: HTMLElement) => {
  const { left, top } = copy
    .querySelector("[data-lifted-block]")!
    .getBoundingClientRect();
  return tr.setMeta(DROPPED_AT, { x: left, y: top });
};

/** Lifts a copy of a block off the page, to follow the pointer. */
export function liftBlock(element: HTMLElement): HTMLElement {
  const block = element.cloneNode(true) as HTMLElement;
  block.dataset.liftedBlock = "";
  let copy = block;
  // In copies of what it is inside of, so that it looks the same.
  let around = element.parentElement!;
  for (; ; around = around.parentElement!) {
    const shell = around.cloneNode(false) as HTMLElement;
    shell.append(copy);
    copy = shell;
    if (around.matches(".page-content")) {
      break;
    }
    copy.style.listStyle = "none";
  }
  for (const name of ["contenteditable", "role", "aria-label", "tabindex"]) {
    copy.removeAttribute(name);
  }
  copy.inert = true;
  copy.ariaHidden = "true";
  copy.dataset.lifted = "";
  // Alone in its copy, a column would take all of the width.
  const { left, width } = (
    getColumnElement(element) ?? around
  ).getBoundingClientRect();
  Object.assign(copy.style, {
    position: "fixed",
    zIndex: "45",
    left: `${left}px`,
    top: "0",
    width: `${width}px`,
    pointerEvents: "none",
  });
  document.body.append(copy);
  const top =
    element.getBoundingClientRect().top - block.getBoundingClientRect().top;
  copy.style.top = `${top}px`;
  return copy;
}

/** Puts a lifted copy back to where it came from. */
export function returnCopy(copy: HTMLElement) {
  const calm = getTiming("calm");
  const remove = () => copy.remove();
  if (calm) {
    copy
      .animate({ transform: "none", opacity: 0.4 }, calm)
      .finished.then(remove, remove);
  } else {
    remove();
  }
}
