export type Pace = "quick" | "calm" | "travel";
export type Timing = { duration: number; easing: string };

/** Turns a duration from a style sheet, such as "0.46s" or "460ms", into ms. */
export function parseDuration(value: string): number {
  const amount = Number.parseFloat(value);
  if (Number.isNaN(amount)) {
    return 0;
  }
  return /[^m]s\s*$/.test(value) ? amount * 1000 : amount;
}

export const prefersLessMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Reads how long something takes and how it speeds up from the theme, so that
 * motion from JavaScript matches the rest. Nothing moves with reduced motion.
 */
export function getTiming(pace: Pace): Timing | null {
  if (prefersLessMotion()) {
    return null;
  }
  const theme = getComputedStyle(document.documentElement);
  const read = (name: string) => theme.getPropertyValue(name).trim();
  const duration = parseDuration(read(`--transition-duration-${pace}`));
  const easing = read(pace === "travel" ? "--ease-travel" : "--ease-settle");
  return duration > 0 ? { duration, easing: easing || "ease-out" } : null;
}

/** Waits, for example until something was seen. Not with reduced motion. */
export const pause = (ms: number) =>
  new Promise<void>((resolve) =>
    setTimeout(resolve, prefersLessMotion() ? 0 : ms),
  );
