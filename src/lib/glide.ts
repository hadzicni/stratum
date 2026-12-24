import { getTiming } from "@/lib/motion";

export type Box = { left: number; top: number; width: number; height: number };

type Spot = {
  element: HTMLElement;
  box: Box;
  /** What cuts the element off where it scrolls out of sight. */
  clip: Element | null;
};

/** Where everything that can move is, by its name. */
export type Spots = Map<string, Spot>;

const motions = new WeakMap<Element, Animation>();
/** What is on its way from one place to another, by its name. */
const flights = new Map<string, { element: HTMLElement; end: () => void }>();

const toBox = ({ left, top, width, height }: DOMRect): Box => ({
  left,
  top,
  width,
  height,
});

const isSame = (a: Box, b: Box) =>
  Math.abs(a.left - b.left) < 1 &&
  Math.abs(a.top - b.top) < 1 &&
  Math.abs(a.width - b.width) < 1;

/** How a box has to move and grow to lie where another one is. */
export function getOffset(from: Box, to: Box) {
  // Text keeps its size. Only what is clearly larger or smaller grows on the way.
  const ratio = to.width > 0 ? from.width / to.width : 1;
  return {
    x: from.left - to.left,
    y: from.top - to.top,
    scale: ratio > 0.8 && ratio < 1.25 ? 1 : ratio,
  };
}

/** The part of a box that another one shows, as an inset for each side. */
export function getInset(box: Box, frame: Box): string | null {
  const top = Math.max(0, frame.top - box.top);
  const left = Math.max(0, frame.left - box.left);
  const bottom = Math.max(0, box.top + box.height - (frame.top + frame.height));
  const right = Math.max(0, box.left + box.width - (frame.left + frame.width));
  if (top + bottom >= box.height || left + right >= box.width) {
    return null;
  }
  return `inset(${top}px ${right}px ${bottom}px ${left}px)`;
}

const getWindowBox = (): Box => ({
  left: 0,
  top: 0,
  width: window.innerWidth,
  height: window.innerHeight,
});

const isInSight = ({ box, clip }: Spot) =>
  getInset(box, getWindowBox()) !== null &&
  (!clip || getInset(box, toBox(clip.getBoundingClientRect())) !== null);

/** Finds everything with a name inside an element, as it is seen right now. */
export function findSpots(root: ParentNode, selector = "[data-glide]"): Spots {
  const spots: Spots = new Map();
  for (const element of root.querySelectorAll<HTMLElement>(selector)) {
    const name = element.dataset.glide!;
    const seen = flights.get(name)?.element ?? element;
    const box = toBox(seen.getBoundingClientRect());
    if (box.width > 0 && !spots.has(name)) {
      const clip = element.closest("[data-glide-clip]");
      spots.set(name, { element, box, clip });
    }
  }
  return spots;
}

/** Lays a copy of an element above everything, where nothing cuts it off. */
function copyAbove(element: HTMLElement, box: Box): HTMLElement {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.inert = true;
  copy.ariaHidden = "true";
  copy.removeAttribute("id");
  delete copy.dataset.glide;
  copy.dataset.flying = "";
  Object.assign(copy.style, {
    position: "fixed",
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    margin: "0",
    zIndex: "45",
    pointerEvents: "none",
  });
  document.body.append(copy);
  return copy;
}

function start(
  element: Element,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  motions.get(element)?.cancel();
  const motion = element.animate(frames, options);
  motions.set(element, motion);
  return motion;
}

/** Takes an element to its new place on a copy, also out of a list that scrolls. */
function fly(name: string, { element, box }: Spot, from: Box) {
  const timing = getTiming("travel")!;
  const copy = copyAbove(element, box);
  const { x, y, scale } = getOffset(from, box);
  const end = () => {
    copy.remove();
    motions.get(element)?.cancel();
    flights.delete(name);
  };
  flights.set(name, { element: copy, end });
  copy.style.transformOrigin = "0 0";
  start(
    copy,
    [
      { transform: `translate(${x}px, ${y}px) scale(${scale})` },
      { transform: "none" },
    ],
    timing,
  ).finished.then(end, () => {});
  start(element, [{ opacity: 0 }, { opacity: 0 }], {
    ...timing,
    fill: "forwards",
  });
}

function leave({ element, box, clip }: Spot) {
  const timing = getTiming("calm")!;
  const inset = clip && getInset(box, toBox(clip.getBoundingClientRect()));
  const copy = copyAbove(element, box);
  if (inset) {
    copy.style.clipPath = inset;
  }
  const remove = () => copy.remove();
  start(copy, [{}, { opacity: 0, transform: "scale(0.94)" }], {
    ...timing,
    fill: "forwards",
  }).finished.then(remove, remove);
}

/**
 * Shows how things got from where they were to where they are now: what stayed in
 * its list slides, what went somewhere else flies there, what is new appears and
 * what is gone fades. It starts from what is seen, also in the middle of a move.
 */
export function glideFrom(before: Spots, root: ParentNode, selector?: string) {
  const travel = getTiming("travel");
  const calm = getTiming("calm");
  if (!travel || !calm) {
    return;
  }
  for (const name of before.keys()) {
    flights.get(name)?.end();
  }
  for (const { element } of before.values()) {
    motions.get(element)?.cancel();
  }
  const after = findSpots(root, selector);

  const slides = new Map<Element, { x: number; y: number }>();
  for (const [name, spot] of after) {
    const old = before.get(name);
    if (!old) {
      if (isInSight(spot)) {
        start(spot.element, [{ opacity: 0, transform: "scale(0.94)" }, {}], {
          ...calm,
          // The others make room first.
          delay: 60,
          fill: "backwards",
        });
      }
      continue;
    }
    if (isSame(old.box, spot.box) || !(isInSight(old) || isInSight(spot))) {
      continue;
    }
    const { x, y, scale } = getOffset(old.box, spot.box);
    if (old.clip !== spot.clip || scale !== 1) {
      fly(name, spot, old.box);
    } else {
      slides.set(spot.element, { x, y });
    }
  }
  for (const [element, { x, y }] of slides) {
    // Something that moves takes along what is inside it.
    const outer = element.parentElement?.closest("[data-glide]");
    const moved = outer ? slides.get(outer) : undefined;
    const dx = x - (moved?.x ?? 0);
    const dy = y - (moved?.y ?? 0);
    start(
      element,
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
      travel,
    );
  }
  for (const [name, spot] of before) {
    if (!after.has(name) && isInSight(spot)) {
      leave(spot);
    }
  }
}
