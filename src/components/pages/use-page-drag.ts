import { useMemo, useRef, useState, type DragEvent } from "react";

import type { PageSummary } from "@/db/pages/page-queries";
import { getSubtreeIds, type MoveTarget } from "@/lib/pages/page-tree";

const EXPAND_AFTER_MS = 600;

type DropPlace = "before" | "inside" | "after";
type Drop = { id: string; place: DropPlace };

/** Lets the user drag pages before, after or into other pages. */
export function usePageDrag({
  pages,
  onMove,
  onHold,
}: {
  pages: PageSummary[];
  onMove: (id: string, target: MoveTarget) => void;
  /** Called while a page is held over another one. */
  onHold: (id: string) => void;
}) {
  const [draggedId, setDraggedId] = useState<string>();
  const [drop, setDrop] = useState<Drop>();
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const blocked = useMemo(
    () => (draggedId ? getSubtreeIds(pages, draggedId) : new Set<string>()),
    [pages, draggedId],
  );

  function update(next: Drop | undefined) {
    if (next?.id === drop?.id && next?.place === drop?.place) {
      return;
    }
    clearTimeout(holdTimer.current);
    if (next?.place === "inside") {
      holdTimer.current = setTimeout(() => onHold(next.id), EXPAND_AFTER_MS);
    }
    setDrop(next);
  }

  function getTarget({ id, place }: Drop): MoveTarget {
    if (place === "inside") {
      return { parentId: id, beforeId: null };
    }
    const { parentId } = pages.find((page) => page.id === id)!;
    if (place === "before") {
      return { parentId, beforeId: id };
    }
    const siblings = pages.filter(
      (page) => page.parentId === parentId && page.id !== draggedId,
    );
    const index = siblings.findIndex((page) => page.id === id);
    return { parentId, beforeId: siblings[index + 1]?.id ?? null };
  }

  const getRowProps = (id: string) => ({
    draggable: true,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = "move";
      // Firefox only starts dragging with some data.
      event.dataTransfer.setData("application/x-stratum-page", id);
      setDraggedId(id);
    },
    onDragOver: (event: DragEvent) => {
      if (!draggedId) {
        return;
      }
      if (blocked.has(id)) {
        update(undefined);
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const { top, height } = event.currentTarget.getBoundingClientRect();
      const position = (event.clientY - top) / height;
      update({
        id,
        place:
          position < 0.28 ? "before" : position > 0.72 ? "after" : "inside",
      });
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      if (draggedId && drop) {
        onMove(draggedId, getTarget(drop));
      }
      setDraggedId(undefined);
      update(undefined);
    },
    onDragEnd: () => {
      setDraggedId(undefined);
      update(undefined);
    },
  });

  return { draggedId, drop, getRowProps };
}
