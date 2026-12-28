import type { Editor } from "@tiptap/core";
import { NodeType, type Node } from "@tiptap/pm/model";

import { toFrame, type Box } from "@/components/editor/position";
import {
  getBlocks,
  getMovedBlock,
  type Block,
} from "@/lib/editor/blocks/move-block";

/** A line between two blocks, within the frame of the editor. */
export type DropPlace = {
  pos: number;
  top: number;
  left: number;
  /** Whether the block would stay where it is. */
  stays: boolean;
  /** The column that it is in, if there are several next to each other. */
  column?: Box;
};

const SAME_LINE_PX = 12;

/** Half of the space between two columns. */
const COLUMN_GAP_PX = 16;

/** Returns the innermost block at a height in the window, in the column below the pointer. */
export function findBlockNear(
  editor: Editor,
  { clientX: x, clientY: y }: { clientX: number; clientY: number },
): Block | undefined {
  return getBlocks(editor.state.doc).findLast(({ pos }) => {
    const element = editor.view.nodeDOM(pos);
    if (!(element instanceof HTMLElement)) {
      return false;
    }
    const { top, bottom } = element.getBoundingClientRect();
    if (y < top - 3 || y >= bottom + 3) {
      return false;
    }
    const column = getColumnElement(element);
    if (!column) {
      return true;
    }
    // The handle of a column is before it. The first and the last one also have what is
    // next to the page.
    const box = column.getBoundingClientRect();
    const row = column.parentElement!.getBoundingClientRect();
    return (
      (x >= box.left - 2 * COLUMN_GAP_PX || box.left - row.left < 1) &&
      (x < box.right || row.right - box.right < 1)
    );
  });
}

/** The column that a block is directly or deeper in. */
export const getColumnElement = (element: HTMLElement): HTMLElement | null =>
  element.closest<HTMLElement>("[data-text-column]");

/**
 * Lists the places that the block at a position can be dropped at, or a new one of a
 * type.
 */
export function getDropPlaces(
  editor: Editor,
  from: number | NodeType,
): DropPlace[] {
  const { doc } = editor.state;
  const size = from instanceof NodeType ? 0 : doc.nodeAt(from)!.nodeSize;
  const places: DropPlace[] = [];

  function visit(parent: Node, start: number, column?: Box) {
    let previous: number | undefined;
    const inToggle = parent.type.name === "toggle";
    parent.forEach((child, offset, index) => {
      const pos = start + offset;
      const element = editor.view.nodeDOM(pos);
      if (!(element instanceof HTMLElement)) {
        return;
      }
      const { top, bottom, left } = toFrame(
        editor,
        element.getBoundingClientRect(),
      );
      const add = (pos: number, top: number) => {
        if (from instanceof NodeType) {
          const $pos = doc.resolve(pos);
          if ($pos.parent.canReplaceWith($pos.index(), $pos.index(), from)) {
            places.push({ pos, top, left, stays: false, column });
          }
          return;
        }
        const stays = pos >= from && pos <= from + size;
        if (stays || getMovedBlock(doc, from, pos)) {
          places.push({ pos, top, left, stays, column });
        }
      };
      if (!inToggle || index > 0) {
        add(pos, previous === undefined ? top - 2 : (previous + top) / 2);
      }
      if (index === parent.childCount - 1) {
        add(pos + child.nodeSize, bottom + 2);
      }
      previous = bottom;
      if (
        /List$/.test(child.type.name) ||
        (child.type.name === "toggle" && child.attrs.open)
      ) {
        visit(child, pos + 1, column);
      } else if (child.type.name === "columns") {
        child.forEach((inner, innerOffset) => {
          const innerPos = pos + 1 + innerOffset;
          const element = editor.view.nodeDOM(innerPos);
          if (element instanceof HTMLElement) {
            const box = toFrame(editor, element.getBoundingClientRect());
            visit(inner, innerPos + 1, box);
          }
        });
      } else if (/Item$/.test(child.type.name)) {
        child.forEach((inner, innerOffset) => {
          if (/List$/.test(inner.type.name)) {
            visit(inner, pos + 1 + innerOffset + 1, column);
          }
        });
      }
    });
  }
  visit(doc, 0);
  return places;
}

/**
 * Picks the place closest to the pointer, in a column only if that is below it. Where the ends of nested lists meet,
 * moving to the right or left chooses the level.
 */
export function pickDropPlace(
  all: DropPlace[],
  y: number,
  left: number,
  x = left,
): DropPlace | undefined {
  const column = all.find(
    ({ column }) =>
      column &&
      x >= column.left - COLUMN_GAP_PX &&
      x < column.right + COLUMN_GAP_PX &&
      y > column.top &&
      y < column.bottom,
  )?.column;
  const places = all.filter((place) => place.column === column);
  const distance = (place: DropPlace) => Math.abs(place.top - y);
  const nearest = Math.min(...places.map(distance));
  const candidates = places
    .filter((place) => distance(place) <= nearest + SAME_LINE_PX)
    .sort((a, b) => a.left - b.left || distance(a) - distance(b));
  const level = (
    candidates.findLast((place) => place.left <= left + 8) ?? candidates[0]
  )?.left;
  return candidates.find((place) => place.left === level);
}
