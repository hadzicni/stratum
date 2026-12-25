import type { Editor } from "@tiptap/core";
import { NodeType, type Node } from "@tiptap/pm/model";

import { toFrame } from "@/components/editor/position";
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
};

const SAME_LINE_PX = 12;

/** Returns the innermost block at a height in the window. */
export function findBlockNear(editor: Editor, y: number): Block | undefined {
  return getBlocks(editor.state.doc).findLast(({ pos }) => {
    const element = editor.view.nodeDOM(pos);
    if (!(element instanceof HTMLElement)) {
      return false;
    }
    const { top, bottom } = element.getBoundingClientRect();
    return top - 3 <= y && y < bottom + 3;
  });
}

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

  function visit(parent: Node, start: number) {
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
            places.push({ pos, top, left, stays: false });
          }
          return;
        }
        const stays = pos >= from && pos <= from + size;
        if (stays || getMovedBlock(doc, from, pos)) {
          places.push({ pos, top, left, stays });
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
        visit(child, pos + 1);
      } else if (/Item$/.test(child.type.name)) {
        child.forEach((inner, innerOffset) => {
          if (/List$/.test(inner.type.name)) {
            visit(inner, pos + 1 + innerOffset + 1);
          }
        });
      }
    });
  }
  visit(doc, 0);
  return places;
}

/**
 * Picks the place closest to the pointer. Where the ends of nested lists meet,
 * moving to the right or left chooses the level.
 */
export function pickDropPlace(
  places: DropPlace[],
  y: number,
  left: number,
): DropPlace | undefined {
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
