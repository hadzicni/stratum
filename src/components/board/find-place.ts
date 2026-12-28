import { getDropIndex, type Point } from "@/lib/motion/drag";
import type { Box } from "@/lib/motion/glide";
import type { ColumnId } from "@/lib/tasks/board";

/** Where a card would land. Without a place in the column, it is at the top. */
export type Place = { column: ColumnId; beforeId?: string | null };

/** How far next to the board a card is let go to stay where it was. */
const LEAVE_PX = 40;

/** Finds the column at the pointer, and the card that the dragged one lies above. */
export function findPlace(
  board: HTMLElement,
  id: string,
  pointer: Point,
  box: Box,
  {
    showColumn,
    arranged,
  }: {
    showColumn: (column: ColumnId) => void;
    /** Whether the cards have an order of their own. */
    arranged: boolean;
  },
): Place | undefined {
  const { left, right, top } = board.getBoundingClientRect();
  if (
    pointer.x < left - LEAVE_PX ||
    pointer.x > right + LEAVE_PX ||
    pointer.y < top - LEAVE_PX
  ) {
    return undefined;
  }
  // On small screens, the buttons lead to the other columns.
  const button = document
    .elementFromPoint(pointer.x, pointer.y)
    ?.closest<HTMLElement>("[data-shows]");
  if (button) {
    showColumn(button.dataset.shows!);
  }
  const sections = [
    ...board.querySelectorAll<HTMLElement>("[data-column]"),
  ].filter((section) => section.checkVisibility());
  const section =
    sections.findLast(
      (section) => section.getBoundingClientRect().left <= pointer.x,
    ) ?? sections[0];
  const column = section.dataset.column!;
  if (column === "done") {
    return { column, beforeId: null };
  }
  const list = section.querySelector("ul")!;
  if (arranged || !list.checkVisibility()) {
    return { column };
  }
  const cards = [
    ...list.querySelectorAll<HTMLElement>("[data-task-id]"),
  ].filter((card) => card.dataset.taskId !== id);
  const { paddingTop, rowGap } = getComputedStyle(list);
  const start =
    list.getBoundingClientRect().top +
    Number.parseFloat(paddingTop) -
    list.scrollTop;
  const index = getDropIndex(
    cards.map((card) => card.offsetHeight),
    Number.parseFloat(rowGap),
    box.top + box.height / 2 - start,
  );
  return { column, beforeId: cards[index]?.dataset.taskId ?? null };
}
