import type { KeyboardEvent, RefObject } from "react";

import {
  CARD_TITLE,
  type useCardFocus,
} from "@/components/board/use-card-focus";
import type { useCardSelection } from "@/components/board/use-card-selection";
import type { BoardTask } from "@/db/tasks/task-queries";
import { useShortcut } from "@/hooks/use-shortcut";
import {
  getNextCard,
  getStep,
  type Column,
  type ColumnId,
} from "@/lib/tasks/board";

const isArrow = (key: string) =>
  key === "ArrowUp" ||
  key === "ArrowDown" ||
  key === "ArrowLeft" ||
  key === "ArrowRight";

const isFolded = (column: Element) =>
  !!column.querySelector("[data-unfold]")?.checkVisibility();

/** What the keyboard does with the cards: go through them, move, select and copy them. */
export function useBoardKeys({
  board,
  columns,
  shown,
  focus: { follow, focusCard },
  selection,
  arranged,
  onShow,
  onMove,
  onMoveSelected,
  onDuplicate,
  onSay,
}: {
  board: RefObject<HTMLElement | null>;
  columns: (Column & { tasks: BoardTask[] })[];
  /** The only column that small screens show. */
  shown: ColumnId;
  focus: ReturnType<typeof useCardFocus>;
  selection: ReturnType<typeof useCardSelection>;
  /** Whether the cards have an order of their own. */
  arranged: boolean;
  onShow: (column: ColumnId) => void;
  onMove: (id: string, column: ColumnId, beforeId?: string | null) => void;
  onMoveSelected: (column: ColumnId) => void;
  onDuplicate: (task: BoardTask) => void;
  /** Tells a screen reader what happened. */
  onSay: (text: string) => void;
}) {
  const { selecting } = selection;

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as Element;
    const id = target.closest<HTMLElement>("[data-task-id]")?.dataset.taskId;
    const { key, altKey, shiftKey } = event;
    if (
      !id ||
      // Keys in the menu and the dialog of a task also arrive here.
      !board.current!.contains(target) ||
      !target.matches(`${CARD_TITLE}, [role=checkbox]`) ||
      event.metaKey ||
      event.ctrlKey
    ) {
      return;
    }
    const from = columns.find(({ tasks }) => tasks.some((t) => t.id === id))!;
    const to = altKey ? undefined : columns[Number(key) - 1];
    if (key === "x" && !altKey) {
      selection.select(
        id,
        from.tasks.map(({ id }) => id),
      );
    } else if (key === "d" && !altKey && !selecting) {
      onDuplicate(from.tasks.find((task) => task.id === id)!);
    } else if (to && selecting) {
      follow({ id, on: "card" });
      onMoveSelected(to.id);
    } else if (to) {
      if (to.id !== from.id) {
        follow({ id, on: "card" });
        // Where only one column is shown, it follows the card.
        onShow(to.id);
        onMove(id, to.id);
        const { title } = from.tasks.find((task) => task.id === id)!;
        onSay(`Moved "${title}" to ${to.title}`);
      }
    } else if (!isArrow(key)) {
      return;
    } else if (altKey) {
      const step =
        key === "ArrowUp" || key === "ArrowDown"
          ? getStep(
              from.tasks.map(({ id }) => id),
              id,
              key === "ArrowUp" ? "up" : "down",
            )
          : undefined;
      // Tasks in "Done" have the order in which they were completed.
      if (step && from.id !== "done" && !arranged) {
        follow({ id, on: "card" });
        onMove(id, from.id, step.beforeId);
        const index = from.tasks.findIndex((task) => task.id === id);
        const place = index + (key === "ArrowUp" ? 0 : 2);
        const { title } = from.tasks[index];
        onSay(`Moved "${title}" to ${place} of ${from.tasks.length}`);
      }
    } else {
      const next = getNextCard(
        [...board.current!.querySelectorAll("section")]
          // The arrows go past a folded column.
          .filter((column) => !isFolded(column))
          .map((column) =>
            [...column.querySelectorAll<HTMLElement>("[data-task-id]")].map(
              (card) => {
                const { top, height } = card.getBoundingClientRect();
                return { id: card.dataset.taskId!, middle: top + height / 2 };
              },
            ),
          ),
        id,
        key,
      );
      if (next) {
        // Takes in what lies between, like Shift and a click.
        if (shiftKey && (key === "ArrowUp" || key === "ArrowDown")) {
          selection.extend(id, next);
        }
        focusCard(next);
      }
    }
    event.preventDefault();
  }

  // The first arrow key leads to the board.
  useShortcut("ArrowDown", () => {
    const first = [
      ...columns.filter(({ id }) => id === shown),
      ...columns,
    ].find(
      ({ id, tasks }) =>
        tasks.length > 0 &&
        !isFolded(board.current!.querySelector(`[data-column="${id}"]`)!),
    )?.tasks[0];
    if (
      document.activeElement !== document.body ||
      !first ||
      !board.current!.checkVisibility()
    ) {
      return false;
    }
    focusCard(first.id);
  });

  return handleKeyDown;
}
