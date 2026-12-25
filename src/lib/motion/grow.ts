import { isInSight, stop, toBox, type Box } from "@/lib/motion/glide";
import { getTiming } from "@/lib/motion/motion";

/**
 * Lets a dialog grow out of the card it belongs to, and return to it. A surface
 * goes from the one to the other, and the dialog on it is cut off at its edges. The
 * circle of the task, which both have, is the point that everything moves around.
 */

type Layout = {
  card: Box;
  dialog: Box;
  /** From the circle in the dialog to the one in the card. */
  offset: { x: number; y: number };
};

/** How far an opening dialog has come, from 0 to 1. */
const growing = new WeakMap<
  HTMLElement,
  { getProgress: () => number; end: () => void }
>();

const mix = (from: number, to: number, progress: number) =>
  from + (to - from) * progress;

/** Where the surface is, and what the dialog has to do to lie on it. */
export function getGrowth({ card, dialog, offset }: Layout, progress: number) {
  const surface: Box = {
    left: mix(card.left, dialog.left, progress),
    top: mix(card.top, dialog.top, progress),
    width: mix(card.width, dialog.width, progress),
    height: mix(card.height, dialog.height, progress),
  };
  const x = mix(offset.x, 0, progress);
  const y = mix(offset.y, 0, progress);
  // The dialog as it is moved, seen from the surface.
  const left = surface.left - (dialog.left + x);
  const top = surface.top - (dialog.top + y);
  return {
    surface,
    move: { x, y },
    inset: {
      top,
      right: dialog.width - left - surface.width,
      bottom: dialog.height - top - surface.height,
      left,
    },
  };
}

function getLayout(card: HTMLElement, dialog: HTMLElement): Layout {
  const middle = (element: HTMLElement) => {
    const circle = element.querySelector("[role=checkbox]") ?? element;
    const { left, top, width, height } = circle.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  };
  const from = middle(card);
  const to = middle(dialog);
  return {
    card: toBox(card.getBoundingClientRect()),
    dialog: toBox(dialog.getBoundingClientRect()),
    offset: { x: from.x - to.x, y: from.y - to.y },
  };
}

const px = (value: number) => `${value}px`;

/** Animates the dialog and a surface below it between two points of the way. */
function animate(
  card: HTMLElement,
  dialog: HTMLElement,
  from: number,
  to: number,
): Animation {
  const timing = { ...getTiming("travel")!, fill: "both" as const };
  const layout = getLayout(card, dialog);
  const styles = [getComputedStyle(card), getComputedStyle(dialog)];
  const [cardLook, dialogLook] = styles.map(
    ({ backgroundColor, boxShadow }) => ({ backgroundColor, boxShadow }),
  );
  const frames = [from, to].map((progress) => ({
    ...getGrowth(layout, progress),
    borderRadius: styles[Math.round(progress)].borderTopLeftRadius,
  }));

  const surface = document.createElement("div");
  Object.assign(surface.style, { position: "fixed", zIndex: "50" });
  // The card as it was, until the dialog can be read.
  const picture = card.cloneNode(true) as HTMLElement;
  picture.inert = true;
  Object.assign(picture.style, {
    position: "fixed",
    zIndex: "50",
    left: px(layout.card.left),
    top: px(layout.card.top),
    width: px(layout.card.width),
    height: px(layout.card.height),
    margin: "0",
    background: "none",
    boxShadow: "none",
    pointerEvents: "none",
  });
  dialog.before(surface);
  dialog.after(picture);

  surface.animate(
    frames.map(({ surface: box, borderRadius }) => ({
      borderRadius,
      left: px(box.left),
      top: px(box.top),
      width: px(box.width),
      height: px(box.height),
    })),
    timing,
  );
  // Not every card has a background. What is below must not shine through.
  surface.animate(
    to === 1
      ? [cardLook, { ...dialogLook, offset: 0.15 }, dialogLook]
      : [dialogLook, { ...dialogLook, offset: 0.6 }, cardLook],
    { duration: timing.duration, fill: "both" },
  );
  picture.animate(
    frames.map(({ move }) => ({
      transform: `translate(${move.x - layout.offset.x}px, ${move.y - layout.offset.y}px)`,
    })),
    timing,
  );
  picture.animate(
    to === 1
      ? { opacity: [1, 0, 0], offset: [0, 0.16, 1] }
      : { opacity: [0, 0, 1, 1], offset: [0, 0.22, 0.5, 1] },
    timing.duration,
  );
  dialog.animate(
    to === 1
      ? { opacity: [0, 0, 1, 1], offset: [0, 0.1, 0.36, 1] }
      : { opacity: [from, 0, 0], offset: [0, 0.28, 1] },
    { duration: timing.duration, fill: to === 1 ? "none" : "forwards" },
  );
  const animation = dialog.animate(
    frames.map(({ move, inset, borderRadius }) => ({
      transform: `translate(${move.x}px, ${move.y}px)`,
      clipPath: `inset(${px(inset.top)} ${px(inset.right)} ${px(inset.bottom)} ${px(inset.left)} round ${borderRadius})`,
      boxShadow: "none",
    })),
    timing,
  );
  const clear = () => {
    surface.remove();
    picture.remove();
  };
  animation.addEventListener("finish", clear);
  animation.addEventListener("cancel", clear);
  return animation;
}

const canBeSeen = (card: HTMLElement) =>
  card.checkVisibility() &&
  isInSight({
    box: toBox(card.getBoundingClientRect()),
    clip: card.closest("[data-glide-clip]"),
  });

/** Lets a dialog that was just opened come out of its card. Returns how to end it. */
export function growFrom(card: HTMLElement, dialog: HTMLElement) {
  if (!getTiming("travel") || !canBeSeen(card)) {
    return;
  }
  // Instead of the way in which other dialogs appear.
  dialog.dataset.grown = "";
  const animation = animate(card, dialog, 0, 1);
  const end = () => animation.cancel();
  animation.addEventListener("finish", end);
  growing.set(dialog, {
    getProgress: () =>
      animation.playState === "running"
        ? (animation.effect!.getComputedTiming().progress ?? 1)
        : 1,
    end,
  });
  return end;
}

/**
 * Lets a dialog that is about to close return to its card, wherever that is once
 * the change was rendered. It is a copy that returns, because the dialog is gone
 * when its task moves to another column.
 */
export function shrinkInto(
  findCard: () => HTMLElement | null | undefined,
  dialog: HTMLElement,
) {
  const calm = getTiming("calm");
  if (!calm || !dialog.checkVisibility()) {
    return;
  }
  const progress = growing.get(dialog)?.getProgress() ?? 1;
  growing.get(dialog)?.end();

  const { left, top, width, height } = dialog.getBoundingClientRect();
  const copy = dialog.cloneNode(true) as HTMLElement;
  copy.inert = true;
  copy.dataset.grown = "";
  // Where the dialog is now, which may be halfway through a swipe.
  Object.assign(copy.style, {
    position: "fixed",
    left: px(left),
    top: px(top),
    width: px(width),
    height: px(height),
    maxWidth: "none",
    maxHeight: "none",
    transform: "none",
  });
  const fields = dialog.querySelectorAll("textarea");
  copy.querySelectorAll("textarea").forEach((field, index) => {
    field.value = fields[index].value;
  });
  const shade = document.createElement("div");
  shade.className = "fixed inset-0 z-50 bg-shade";
  shade.style.pointerEvents = "none";
  document.body.append(shade, copy);
  // The part that scrolls is inside of the dialog.
  const [to, from] = [copy, dialog].map(
    (element) => element.querySelector("form")?.parentElement,
  );
  if (to && from) {
    to.scrollTop = from.scrollTop;
  }
  // All of it, with the shade.
  dialog.parentElement!.parentElement!.style.visibility = "hidden";

  requestAnimationFrame(() => {
    shade.animate({ opacity: [progress, 0] }, calm).onfinish = () =>
      shade.remove();
    const card = findCard();
    if (card) {
      stop(card);
    }
    if (!card || !canBeSeen(card)) {
      copy.animate({ opacity: 0, scale: 0.96 }, calm).onfinish = () =>
        copy.remove();
      return;
    }
    const animation = animate(card, copy, progress, 0);
    const hidden = card.animate({ opacity: [0, 0] }, 1e6);
    animation.addEventListener("finish", () => {
      hidden.cancel();
      copy.remove();
    });
  });
}
