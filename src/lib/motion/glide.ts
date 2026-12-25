import { getTiming, type Timing } from "@/lib/motion/motion";

export type Box = { left: number; top: number; width: number; height: number };

type Spot = {
  element: HTMLElement;
  box: Box;
  /** What cuts the element off where it scrolls out of sight. */
  clip: Element | null;
  /** It lies behind text, as the mark of the current view does, and must stay there. */
  behind: boolean;
};

/** Where everything that can move is, by its name. */
export type Spots = Map<string, Spot>;

type Motion = { animation: Animation; to?: Box };

/** What an element is doing, and where that ends. */
const motions = new WeakMap<Element, Motion>();
/** Copies on their way from one place to another, by name. */
const flights = new Map<string, { copy: HTMLElement; end: () => void }>();
/** The lists that were there when places were last looked up. */
const lists = new WeakSet<Element>();

export const toBox = ({ left, top, width, height }: DOMRect): Box => ({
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

/** Where something lies while it slides: over what only appears. */
export const getLayer = (behind: boolean, isLead: boolean): Keyframe =>
  behind ? {} : { zIndex: isLead ? 2 : 1 };

/** Whether something gets to its new place on a copy, which lies above everything. */
export const needsCopy = (
  old: Pick<Spot, "clip">,
  spot: Pick<Spot, "clip" | "behind">,
  scale: number,
) => !spot.behind && (old.clip !== spot.clip || scale !== 1);

/** What moves furthest goes over the others: the one that was moved. */
export function getLead<T extends { x: number; y: number }>(
  slides: T[],
): T | undefined {
  const way = ({ x, y }: T) => Math.hypot(x, y);
  return slides.reduce<T | undefined>(
    (lead, slide) =>
      // Of two that change places, the one that goes up.
      !lead ||
      way(slide) - way(lead) > 1 ||
      (way(lead) - way(slide) <= 1 && slide.y > lead.y)
        ? slide
        : lead,
    undefined,
  );
}

const getWindowBox = (): Box => ({
  left: 0,
  top: 0,
  width: window.innerWidth,
  height: window.innerHeight,
});

export const isInSight = ({ box, clip }: Pick<Spot, "box" | "clip">) =>
  getInset(box, getWindowBox()) !== null &&
  (!clip || getInset(box, toBox(clip.getBoundingClientRect())) !== null);

/** Finds where everything is before something changes, for `glideFrom()`. */
export function takeSpots(root: HTMLElement, selector?: string): Spots {
  root.querySelectorAll("[data-glide-clip]").forEach((list) => lists.add(list));
  return findSpots(root, selector);
}

/** Finds everything with a name inside an element, as it is seen right now. */
function findSpots(
  root: ParentNode,
  selector = "[data-glide]",
  inFlight = true,
): Spots {
  const spots: Spots = new Map();
  for (const element of root.querySelectorAll<HTMLElement>(selector)) {
    const name = element.dataset.glide!;
    const seen = (inFlight && flights.get(name)?.copy) || element;
    const box = toBox(seen.getBoundingClientRect());
    if (box.width > 0 && !spots.has(name)) {
      const clip = element.closest("[data-glide-clip]");
      const behind = Number(getComputedStyle(element).zIndex) < 0;
      spots.set(name, { element, box, clip, behind });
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
  Object.assign(copy.style, {
    position: "fixed",
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    margin: "0",
    // Also above the dialog it is in.
    zIndex: element.closest("[role=dialog]") ? "55" : "45",
    pointerEvents: "none",
  });
  document.body.append(copy);
  return copy;
}

function start(
  element: Element,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
  to?: Box,
) {
  motions.get(element)?.animation.cancel();
  const animation = element.animate(frames, options);
  motions.set(element, { animation, to });
  return animation;
}

/** Ends what an element is doing, so that it is where it belongs. */
export function stop(element: HTMLElement) {
  if (element.dataset.glide) {
    flights.get(element.dataset.glide)?.end();
  }
  motions.get(element)?.animation.cancel();
  motions.delete(element);
}

/** Takes an element to its new place on a copy, also out of a list that scrolls. */
function fly(
  name: string,
  { element, box }: Spot,
  from: Box,
  timing: Timing,
  /** How it is scaled and turned at first, around its middle. */
  pose?: string,
) {
  const copy = copyAbove(element, box);
  const { x, y, scale } = getOffset(from, box);
  const end = () => {
    copy.remove();
    flights.delete(name);
    stop(element);
  };
  flights.set(name, { copy, end });
  copy.style.transformOrigin = pose ? "center" : "0 0";
  // Lifted off the page on the way.
  copy.animate(
    {
      boxShadow: [null, "var(--shadow-raised)", null],
    } as PropertyIndexedKeyframes,
    timing.duration,
  );
  start(
    copy,
    [
      {
        transform: `translate(${x}px, ${y}px) ${pose ?? `scale(${scale})`}`,
      },
      { transform: "none" },
    ],
    timing,
  ).finished.then(end, () => {});
  start(
    element,
    [{ opacity: 0 }, { opacity: 0 }],
    { ...timing, fill: "forwards" },
    box,
  );
}

function leave({ element, box, clip }: Spot, after: Spots, timing: Timing) {
  const inset = clip && getInset(box, toBox(clip.getBoundingClientRect()));
  const copy = copyAbove(element, box);
  for (const part of copy.querySelectorAll<HTMLElement>("[data-glide]")) {
    // It goes its own way.
    if (after.has(part.dataset.glide!)) {
      part.style.visibility = "hidden";
    }
  }
  if (inset) {
    copy.style.clipPath = inset;
  }
  const remove = () => copy.remove();
  start(copy, [{}, { opacity: 0, transform: "scale(0.94)" }], {
    ...timing,
    fill: "forwards",
  }).finished.then(remove, remove);
}

function isOnItsWay(name: string, element: Element, box: Box) {
  const motion = motions.get(element);
  return (
    !!motion?.to &&
    isSame(motion.to, box) &&
    (flights.has(name) || motion.animation.playState !== "finished")
  );
}

/** Measures where things come to rest, without disturbing what still moves. */
function findPlaces(root: HTMLElement, selector?: string): Spots {
  const moving = root
    .getAnimations({ subtree: true })
    .filter((animation) =>
      Number.isFinite(animation.effect?.getComputedTiming().endTime),
    );
  const times = moving.map((animation) => animation.currentTime);
  for (const animation of moving) {
    animation.currentTime = animation.effect!.getComputedTiming()
      .endTime as number;
  }
  const spots = findSpots(root, selector, false);
  moving.forEach((animation, index) => {
    animation.currentTime = times[index];
  });
  return spots;
}

/**
 * Shows how things got from where they were to where they are now: what stayed in
 * its list slides, what went somewhere else flies there, what is new appears and
 * what is gone fades. A list that comes or goes as a whole does so by itself. It starts from what is seen, also in the middle of a move,
 * and leaves alone what is already on its way to the right place.
 */
export function glideFrom(before: Spots, root: HTMLElement, selector?: string) {
  const travel = getTiming("travel");
  const calm = getTiming("calm");
  if (!travel || !calm) {
    return;
  }
  const now = findSpots(root, selector, false);
  const after = findPlaces(root, selector);
  /** Whether it comes or goes together with what it is inside of. */
  const isPartOfMissing = (element: Element, spots: Spots) => {
    const outer = element.parentElement?.closest<HTMLElement>("[data-glide]");
    return !!outer && !spots.has(outer.dataset.glide!);
  };

  const slides = new Map<
    Element,
    { x: number; y: number; box: Box; behind: boolean }
  >();
  for (const [name, spot] of after) {
    const { element, box } = spot;
    const old = before.get(name);
    if (
      isOnItsWay(name, element, box) ||
      // A transition of the page itself takes it there.
      (old && isSame(old.box, now.get(name)!.box))
    ) {
      continue;
    }
    flights.get(name)?.end();
    stop(element);
    if (!old) {
      const isListNew = spot.clip && !lists.has(spot.clip);
      if (!isListNew && !isPartOfMissing(element, before) && isInSight(spot)) {
        start(
          element,
          [{ opacity: 0, transform: "scale(0.94)" }, {}],
          // The others make room first.
          { ...calm, delay: 60, fill: "backwards" },
          box,
        );
      }
      continue;
    }
    if (isSame(old.box, box) || !(isInSight(old) || isInSight(spot))) {
      continue;
    }
    const { x, y, scale } = getOffset(old.box, box);
    if (needsCopy(old, spot, scale)) {
      fly(name, spot, old.box, travel);
    } else {
      slides.set(element, { x, y, box, behind: spot.behind });
    }
  }

  const lead = getLead([...slides.values()]);
  for (const [element, slide] of slides) {
    // Something that moves takes along what is inside it.
    const outer = element.parentElement?.closest("[data-glide]");
    const moved = outer ? slides.get(outer) : undefined;
    const x = slide.x - (moved?.x ?? 0);
    const y = slide.y - (moved?.y ?? 0);
    const layer = getLayer(slide.behind, slide === lead);
    start(
      element,
      [
        { transform: `translate(${x}px, ${y}px)`, ...layer },
        { transform: "none", ...layer },
      ],
      travel,
      slide.box,
    );
  }

  for (const [name, spot] of before) {
    if (!after.has(name)) {
      flights.get(name)?.end();
      const isListGone = spot.clip && !spot.clip.isConnected;
      if (
        !isListGone &&
        // A copy would fade out in front of the text.
        !spot.behind &&
        !isPartOfMissing(spot.element, after) &&
        isInSight(spot)
      ) {
        leave(spot, after, calm);
      }
    }
  }
}

/** Lifts a copy off the page, to follow the pointer. */
export function liftCopy(
  element: HTMLElement,
  /** Something smaller to show at the pointer instead. */
  small: HTMLElement | undefined,
  pointer: { x: number; y: number },
): { copy: HTMLElement; box: Box } {
  let box = toBox(element.getBoundingClientRect());
  if (small) {
    small.style.position = "fixed";
    document.body.append(small);
    const { width, height } = small.getBoundingClientRect();
    small.remove();
    box = { left: pointer.x - 18, top: pointer.y - height / 2, width, height };
  }
  const copy = copyAbove(small ?? element, box);
  copy.dataset.lifted = "";
  return { copy, box };
}

/**
 * Puts a lifted copy down where the element with this name is now. If the copy only
 * contains it, that part goes there, and the rest fades.
 */
export function settle(
  name: string,
  root: ParentNode,
  copy: HTMLElement,
  from: Box,
  pose: string,
) {
  const timing = getTiming("travel");
  const selector = `[data-glide="${name}"]`;
  const part = copy.querySelector<HTMLElement>(selector);
  const calm = getTiming("calm");
  if (part && calm) {
    from = toBox(part.getBoundingClientRect());
    part.style.visibility = "hidden";
    const remove = () => copy.remove();
    copy.animate({ opacity: 0 }, calm).finished.then(remove, remove);
  } else {
    copy.remove();
  }
  // It may just have begun to appear there.
  root.querySelectorAll<HTMLElement>(selector).forEach(stop);
  const spot = findSpots(root, selector, false).get(name);
  if (timing && spot && isInSight(spot)) {
    flights.get(name)?.end();
    fly(name, spot, from, timing, part ? undefined : pose);
  }
}
