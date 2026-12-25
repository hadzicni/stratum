import { liftCopy, settle, type Box } from "@/lib/motion/glide";
import { prefersLessMotion } from "@/lib/motion/motion";

/** How far a mouse goes before it drags instead of clicking. */
const DRAG_AFTER_PX = 5;
/** How long a finger rests before it drags instead of scrolling. */
const HOLD_MS = 280;
const HOLD_PX = 8;
/** How close to the edge of a list it starts to scroll, and how fast. */
const EDGE_PX = 56;
const MAX_SCROLL_PX = 13;
const MAX_TILT = 3;

export type Point = { x: number; y: number };

export type DragOptions<Target> = {
  /** The name of the element for `data-glide`. */
  name: string;
  /** Stays in the page during the drag, unlike the element, which may move. */
  root: HTMLElement;
  /** Shown at the pointer instead of a copy of the element. */
  createCopy?: () => HTMLElement;
  /** Finds where the element would land. The box is that of the copy. */
  findTarget: (pointer: Point, box: Box) => Target | undefined;
  /** Called when it starts, and whenever it would land somewhere else. */
  onTarget: (target: Target | undefined) => void;
  /** Called when it ends, without a target if there is none or it was canceled. */
  onEnd: (target: Target | undefined) => void;
};

/** How far to scroll now, when something is held at this place of a list. */
export function getScrollStep(at: number, start: number, end: number): number {
  const edge = Math.min(EDGE_PX, (end - start) / 4);
  const near = (distance: number) =>
    Math.min(1, Math.max(0, (edge - distance) / edge));
  return Math.round((near(end - at) - near(at - start)) * MAX_SCROLL_PX);
}

/**
 * Where in a list something lands: before the first item whose middle lies below
 * it. The places are those without the dragged item, so that they do not change
 * while the list makes room for it.
 */
export function getDropIndex(
  heights: number[],
  gap: number,
  /** From the start of the list. */
  y: number,
): number {
  let top = 0;
  const index = heights.findIndex((height) => {
    const middle = top + height / 2;
    top += height + gap;
    return y < middle;
  });
  return index === -1 ? heights.length : index;
}

const isScrollable = (element: Element) =>
  element.scrollHeight > element.clientHeight &&
  /auto|scroll/.test(getComputedStyle(element).overflowY);

const isScrollableSideways = (element: Element) =>
  element.scrollWidth > element.clientWidth &&
  /auto|scroll/.test(getComputedStyle(element).overflowX);

function findOuter(
  element: Element | null,
  test: (element: Element) => boolean,
) {
  while (element && !test(element)) {
    element = element.parentElement;
  }
  return element;
}

/** Scrolls what lies under the pointer when it is held near its edge. */
function scrollAt({ x, y }: Point): boolean {
  const at = document.elementFromPoint(
    Math.min(Math.max(x, 1), window.innerWidth - 1),
    Math.min(Math.max(y, 1), window.innerHeight - 1),
  );
  const scrolledSideways = scrollSideways(
    findOuter(at, isScrollableSideways),
    x,
  );
  const element = findOuter(at, isScrollable);
  const { top, bottom } = element?.getBoundingClientRect() ?? {
    top: 0,
    bottom: window.innerHeight,
  };
  const scroller = element ?? document.scrollingElement!;
  const before = scroller.scrollTop;
  scroller.scrollTop += getScrollStep(
    y,
    Math.max(top, 0),
    Math.min(bottom, window.innerHeight),
  );
  return scroller.scrollTop !== before || scrolledSideways;
}

function scrollSideways(scroller: Element | null, x: number): boolean {
  if (!scroller) {
    return false;
  }
  const { left, right } = scroller.getBoundingClientRect();
  const before = scroller.scrollLeft;
  scroller.scrollLeft += getScrollStep(
    x,
    Math.max(left, 0),
    Math.min(right, window.innerWidth),
  );
  return scroller.scrollLeft !== before;
}

/**
 * Drags an element with a mouse, pen or finger. Call it when the pointer goes down.
 * A copy follows the pointer, and settles where the element is when it ends.
 */
export function startDrag<Target>(
  event: PointerEvent,
  element: HTMLElement,
  { name, root, createCopy, findTarget, onTarget, onEnd }: DragOptions<Target>,
) {
  if (event.button !== 0 || !event.isPrimary) {
    return;
  }
  const { pointerId } = event;
  const touch = event.pointerType === "touch";
  // Touch events keep arriving here, also after the element has moved.
  const touched = event.target as Element;
  const start = { x: event.clientX, y: event.clientY };
  let pointer = start;
  let copy: HTMLElement | undefined;
  let box: Box;
  let target: Target | undefined;
  let tilt = 0;
  let lastX = start.x;
  let frame = 0;

  const listeners = new AbortController();
  const { signal } = listeners;
  const holding = touch ? setTimeout(begin, HOLD_MS) : undefined;

  const getBox = (): Box => ({
    ...box,
    left: box.left + pointer.x - start.x,
    top: box.top + pointer.y - start.y,
  });

  function updateTarget() {
    const next = findTarget(pointer, getBox());
    if (JSON.stringify(next) !== JSON.stringify(target)) {
      target = next;
      onTarget(target);
    }
  }

  function begin() {
    clearTimeout(holding);
    ({ copy, box } = liftCopy(element, createCopy?.(), start));
    try {
      root.setPointerCapture(pointerId);
    } catch {
      // The pointer is gone already, and its end arrives next.
    }
    document.documentElement.dataset.dragging = "";
    document.getSelection()?.empty();
    if (touch) {
      navigator.vibrate?.(8);
    }
    target = findTarget(pointer, getBox());
    onTarget(target);
    frame = requestAnimationFrame(draw);
  }

  function draw() {
    if (!root.isConnected) {
      finish(false);
      return;
    }
    if (scrollAt(pointer)) {
      updateTarget();
    }
    // Leans a little into the direction it is pulled.
    const lean = prefersLessMotion() ? 0 : (pointer.x - lastX) * 0.4;
    lastX = pointer.x;
    tilt += (Math.max(-MAX_TILT, Math.min(MAX_TILT, lean)) - tilt) * 0.14;
    copy!.style.transform = `translate(${pointer.x - start.x}px, ${pointer.y - start.y}px) rotate(${tilt}deg)`;
    frame = requestAnimationFrame(draw);
  }

  function finish(drop: boolean) {
    clearTimeout(holding);
    listeners.abort();
    cancelAnimationFrame(frame);
    if (!copy) {
      return;
    }
    delete document.documentElement.dataset.dragging;
    // Otherwise the end of the drag would click on what lies there.
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, true));
    onEnd(drop ? target : undefined);
    settle(name, root, copy, getBox(), `scale(1.02) rotate(${tilt}deg)`);
  }

  const listen = <Type extends keyof WindowEventMap>(
    type: Type,
    listener: (event: WindowEventMap[Type]) => void,
    options?: AddEventListenerOptions,
  ) => window.addEventListener(type, listener, { signal, ...options });

  listen("pointermove", (event) => {
    if (event.pointerId !== pointerId) {
      return;
    }
    if (!touch && event.buttons === 0) {
      // Its end went somewhere else, such as into the menu of a click with Control.
      finish(false);
      return;
    }
    pointer = { x: event.clientX, y: event.clientY };
    if (copy) {
      updateTarget();
      return;
    }
    const distance = Math.hypot(pointer.x - start.x, pointer.y - start.y);
    if (touch ? distance > HOLD_PX : distance > DRAG_AFTER_PX) {
      if (touch) {
        finish(false);
      } else {
        begin();
      }
    }
  });
  listen("pointerup", (event) => {
    if (event.pointerId === pointerId) {
      finish(true);
    }
  });
  listen("pointercancel", (event) => {
    if (event.pointerId === pointerId) {
      finish(false);
    }
  });
  listen("blur", () => finish(false));
  listen(
    "keydown",
    (event) => {
      if (copy && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    },
    { capture: true },
  );
  listen("selectstart" as "select", (event) => event.preventDefault());
  listen("contextmenu", (event) => {
    if (touch) {
      event.preventDefault();
    }
  });
  touched.addEventListener(
    "touchmove",
    (event) => {
      if (copy && event.cancelable) {
        event.preventDefault();
      }
    },
    { passive: false, signal },
  );
}
