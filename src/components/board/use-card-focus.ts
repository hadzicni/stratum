import { useEffect, useRef, type RefObject } from "react";

import type { ColumnId } from "@/lib/tasks/board";

/** What stands for a card when it has the focus. */
export const CARD_TITLE = "[role=button][aria-haspopup=dialog]";

/** What gets the focus once the board has changed: the card itself or its menu. */
type Target =
  | {
      id: string;
      on: "card" | "menu";
      /** Gets it instead if the card is gone. */
      next?: string;
    }
  /** A column that was folded or opened. */
  | { id: ColumnId; on: "column" };

/** What a folded column is. */
const getStrip = (column: Element) =>
  column.querySelector<HTMLElement>("[data-unfold]");

/** Keeps the focus at a card while the board changes. */
export function useCardFocus(
  board: RefObject<HTMLElement | null>,
  {
    tasks,
    columns,
    shown,
    selecting,
  }: { tasks: unknown; columns: unknown; shown: ColumnId; selecting: boolean },
  onShow: (column: ColumnId) => void,
) {
  const focus = useRef<Target>(undefined);

  // The focus follows a card moved with its menu or dialog. If its column is not
  // shown, it goes to the button that shows it.
  useEffect(() => {
    const to = focus.current;
    focus.current = undefined;
    if (to?.on === "column") {
      board
        .current!.querySelector<HTMLElement>(
          `[data-column="${to.id}"] :is([data-unfold], [data-column-menu])`,
        )
        ?.focus();
      return;
    }
    const [card] = [to?.id, to?.next].flatMap(
      (id) => board.current?.querySelector(`[data-task-id="${id}"]`) ?? [],
    );
    if (to && card) {
      const column = card.closest("section")!;
      const target = column.checkVisibility()
        ? card.checkVisibility()
          ? card.querySelector<HTMLElement>(
              to.on === "card" ? CARD_TITLE : '[aria-haspopup="menu"]',
            )
          : getStrip(column)
        : board.current!.querySelector<HTMLElement>(
            `[data-shows="${column.dataset.column}"]`,
          );
      target?.focus();
    }
  }, [board, tasks, columns, shown, selecting]);

  /** Gives the focus to a card with the next change of the board. */
  function follow(target: Target) {
    focus.current = target;
  }

  /** Gives it to a card now, whose column may not be shown yet. */
  function focusCard(id: string) {
    const card = board.current!.querySelector(`[data-task-id="${id}"]`)!;
    const column = card.closest<HTMLElement>("section")!;
    if (!card.checkVisibility() && column.checkVisibility()) {
      getStrip(column)?.focus();
    } else if (column.checkVisibility()) {
      card.querySelector<HTMLElement>(CARD_TITLE)?.focus();
    } else {
      follow({ id, on: "card" });
      onShow(column.dataset.column!);
    }
  }

  return { follow, focusCard };
}
