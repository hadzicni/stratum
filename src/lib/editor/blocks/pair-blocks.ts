import type { Node } from "@tiptap/pm/model";

import type { Block } from "@/lib/editor/blocks/move-block";

export type BlockPairs = {
  /** Where each block was before, by where it is now. New ones are left out. */
  before: Map<number, number>;
  /** The blocks that changed places, by where they are now. */
  moved: Set<number>;
};

/**
 * Finds out which block is which after a change. A block that was moved, also by
 * undoing, is still the same node, only somewhere else.
 */
export function pairBlocks(
  before: Block[],
  after: Block[],
  /** Where a change moved a position to. */
  mapPosition: (pos: number) => number,
): BlockPairs {
  const pairs: BlockPairs = { before: new Map(), moved: new Set() };
  const free = new Map(after.map(({ pos, node }) => [pos, node]));

  function pair({ pos }: Block, now: number) {
    pairs.before.set(now, pos);
    free.delete(now);
  }

  const rest = before.filter((block) => {
    const now = mapPosition(block.pos);
    const stayed = free.get(now) === block.node;
    if (stayed) {
      pair(block, now);
    }
    return !stayed;
  });

  const places = new Map<Node, number>();
  free.forEach((node, pos) => places.set(node, pos));
  const changed = rest.filter((block) => {
    const now = places.get(block.node);
    if (now === undefined || !free.has(now)) {
      return true;
    }
    pair(block, now);
    pairs.moved.add(now);
    return false;
  });

  // The text in it is not the same anymore.
  for (const block of changed) {
    const now = mapPosition(block.pos);
    if (free.has(now)) {
      pair(block, now);
    }
  }
  return pairs;
}
