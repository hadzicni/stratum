import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import type { Editor } from "@tiptap/core";

import {
  liftBlock,
  returnCopy,
  setDroppedAt,
} from "@/components/editor/blocks/block-motion";
import {
  getColumnElement,
  getDropPlaces,
  pickDropPlace,
  type DropPlace,
} from "@/components/editor/blocks/drag";
import { getFrame, toFrame } from "@/components/editor/position";
import { moveBlock } from "@/lib/editor/blocks/move-block";

type Drag = {
  pos: number;
  startX: number;
  startY: number;
  /** Set once the pointer has moved far enough to not be a click. */
  places?: DropPlace[];
  left: number;
  /** Follows the pointer. */
  copy?: HTMLElement;
};

const DRAG_AFTER_PX = 4;
const SCROLL_ZONE_PX = 56;

/**
 * Lets the user move the block at a position with its handle: a copy follows the pointer, and
 * `drop` says where it would land. A press that does not move is a click.
 */
export function useBlockDrag(
  editor: Editor,
  pos: number | undefined,
  { onClick, onDrop }: { onClick: () => void; onDrop: () => void },
) {
  const [drop, setDrop] = useState<DropPlace>();
  const [dragged, setDragged] = useState<CSSProperties>();
  const drag = useRef<Drag>(undefined);

  function updateDrop({
    clientX,
    clientY,
  }: {
    clientX: number;
    clientY: number;
  }) {
    const current = drag.current;
    if (!current?.places) {
      return;
    }
    current.copy!.style.transform = `translate(${clientX - current.startX}px, ${clientY - current.startY}px)`;
    const { top, left } = getFrame(editor).getBoundingClientRect();
    setDrop(
      pickDropPlace(
        current.places,
        clientY - top,
        current.left + clientX - current.startX,
        clientX - left,
      ),
    );
    if (clientY < SCROLL_ZONE_PX) {
      window.scrollBy(0, -12);
    } else if (clientY > window.innerHeight - SCROLL_ZONE_PX) {
      window.scrollBy(0, 12);
    }
  }

  function endDrag() {
    const copy = drag.current?.copy;
    if (copy) {
      returnCopy(copy);
    }
    delete document.documentElement.dataset.dragging;
    drag.current = undefined;
    setDragged(undefined);
    setDrop(undefined);
  }

  const scroll = useEffectEvent(updateDrop);
  const stop = useEffectEvent(endDrag);

  // Scrolls on while the pointer rests at the edge, and stops on Escape.
  useEffect(() => {
    if (!dragged) {
      return;
    }
    let last: globalThis.PointerEvent | undefined;
    const remember = (event: globalThis.PointerEvent) => {
      last = event;
    };
    const timer = setInterval(() => last && scroll(last), 16);
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        stop();
      }
    };
    window.addEventListener("pointermove", remember);
    window.addEventListener("keydown", cancel);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointermove", remember);
      window.removeEventListener("keydown", cancel);
    };
  }, [dragged]);

  const gripHandlers = {
    onPointerDown(event: PointerEvent) {
      if (pos === undefined || event.button !== 0) {
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = {
        pos,
        startX: event.clientX,
        startY: event.clientY,
        left: 0,
      };
    },
    onPointerMove(event: PointerEvent) {
      const current = drag.current;
      if (!current) {
        return;
      }
      if (!current.places) {
        const distance = Math.hypot(
          event.clientX - current.startX,
          event.clientY - current.startY,
        );
        const element = editor.view.nodeDOM(current.pos);
        if (distance < DRAG_AFTER_PX || !(element instanceof HTMLElement)) {
          return;
        }
        const { top, bottom, left } = toFrame(
          editor,
          element.getBoundingClientRect(),
        );
        current.left = left;
        current.places = getDropPlaces(editor, current.pos);
        current.copy = liftBlock(element);
        document.documentElement.dataset.dragging = "";
        const column = getColumnElement(element);
        const box = column && toFrame(editor, column.getBoundingClientRect());
        setDragged({
          top,
          height: bottom - top,
          left: box?.left ?? 0,
          right: box ? `calc(100% - ${box.right}px)` : 0,
        });
      }
      updateDrop(event);
    },
    onPointerUp() {
      const current = drag.current;
      if (!current) {
        return;
      }
      if (!current.places) {
        onClick();
      } else if (drop) {
        const tr = moveBlock(editor.state, current.pos, drop.pos);
        if (tr && current.copy) {
          editor.view.dispatch(setDroppedAt(tr, current.copy));
          editor.view.focus();
          current.copy.remove();
          current.copy = undefined;
        }
        onDrop();
      }
      endDrag();
    },
    onPointerCancel: endDrag,
  };

  return {
    drop,
    /** Where the block still is. */
    dragged,
    isDragging: () => drag.current !== undefined,
    gripHandlers,
  };
}
