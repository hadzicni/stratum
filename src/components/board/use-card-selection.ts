import { useState } from "react";

import type { BoardTask } from "@/db/tasks/task-queries";
import { getRange } from "@/lib/tasks/board";

/** The cards that are selected, to change all of them at once. */
export function useCardSelection(tasks: BoardTask[]) {
  const [selection, setSelection] = useState<{
    ids: string[];
    /** Where a range starts: the card that was selected last. */
    lastId?: string;
  }>({ ids: [] });
  // Some of them may be gone by now.
  const selected = tasks.filter(({ id }) => selection.ids.includes(id));

  return {
    selected,
    selecting: selected.length > 0,
    isSelected: (id: string) => selection.ids.includes(id),
    /**
     * Selects a card or takes it out, or selects all from the last one to it. `ids` are
     * those of its column.
     */
    select(id: string, ids: string[], range = false) {
      setSelection(({ ids: before, lastId }) => {
        if (range) {
          const added = getRange(ids, lastId ?? id, id);
          return { ids: [...new Set([...before, ...added])], lastId: id };
        }
        return before.includes(id)
          ? { ids: before.filter((other) => other !== id) }
          : { ids: [...before, id], lastId: id };
      });
    },
    /** Takes in two cards that lie next to each other. */
    extend(id: string, next: string) {
      setSelection(({ ids }) => ({
        ids: [...new Set([...ids, id, next])],
        lastId: next,
      }));
    },
    clear: () => setSelection({ ids: [] }),
  };
}
