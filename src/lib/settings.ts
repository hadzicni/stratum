/*
 * How the app looks and where it starts belongs to the device, like the theme:
 * a phone can start with the week and a desktop with the board. So it is in
 * cookies, which are known before anything is shown.
 */
export const DENSITY_COOKIE = "density";
export const START_COOKIE = "start";

/** The longest time browsers keep a cookie. */
export const SETTINGS_MAX_AGE = 60 * 60 * 24 * 400;

export const DENSITIES = ["comfortable", "compact"] as const;
export type Density = (typeof DENSITIES)[number];

export const START_VIEWS = ["board", "week", "month"] as const;
export type StartView = (typeof START_VIEWS)[number];

export type Settings = { density: Density; start: StartView };

/** Falls back to the first value for anything unknown. */
function oneOf<T extends string>(values: readonly T[], value: unknown): T {
  return values.find((known) => known === value) ?? values[0];
}

export function parseSettings(input: {
  density?: unknown;
  start?: unknown;
}): Settings {
  return {
    density: oneOf(DENSITIES, input.density),
    start: oneOf(START_VIEWS, input.start),
  };
}

/** The view that "/" leads to. */
export function getStartHref(start: unknown): `/${StartView}` {
  return `/${oneOf(START_VIEWS, start)}`;
}

/** Runs before the first paint, so that no card changes its size after it. */
export const DENSITY_SCRIPT = `if(/(^|; )${DENSITY_COOKIE}=compact(;|$)/.test(document.cookie))document.documentElement.dataset.density="compact"`;
