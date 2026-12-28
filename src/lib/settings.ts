import { ARRANGE_BY, type Arrangement } from "@/lib/tasks/arrangement";

/*
 * How the app looks and where it starts belongs to the device, like the theme:
 * a phone can start with the week and a desktop with the board. So it is in
 * cookies, which are known before anything is shown.
 */
export const DENSITY_COOKIE = "density";
export const START_COOKIE = "start";
export const SIDEBAR_COOKIE = "sidebar";
export const SORT_COOKIE = "sort";
export const GROUP_COOKIE = "group";

/** The longest time browsers keep a cookie. */
export const SETTINGS_MAX_AGE = 60 * 60 * 24 * 400;

export const DENSITIES = ["comfortable", "compact"] as const;
export type Density = (typeof DENSITIES)[number];

export const START_VIEWS = ["board", "week", "month"] as const;
export type StartView = (typeof START_VIEWS)[number];

/** Changed with a button in the sidebar, not in the settings. */
export const SIDEBARS = ["open", "collapsed"] as const;
export type SidebarWidth = (typeof SIDEBARS)[number];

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

export const parseSidebar = (value: unknown): SidebarWidth =>
  oneOf(SIDEBARS, value);

/** How the cards of every board are arranged, which its menu changes. */
export const parseArrangement = ({
  sort,
  group,
}: {
  sort?: unknown;
  group?: unknown;
}): Arrangement => ({
  sort: oneOf(ARRANGE_BY, sort),
  group: oneOf(ARRANGE_BY, group),
});

/** The view that "/" leads to. */
export function getStartHref(start: unknown): `/${StartView}` {
  return `/${oneOf(START_VIEWS, start)}`;
}

const setBeforePaint = (name: string, value: string) =>
  `if(/(^|; )${name}=${value}(;|$)/.test(document.cookie))document.documentElement.dataset.${name}="${value}"`;

/** Where the browser keeps which groups are folded. The server does not know them. */
export const FOLDED_GROUPS_KEY = "folded-groups";

// It fails where the browser does not allow storage.
const SET_FOLDED_GROUPS = `try{const folded=localStorage.getItem("${FOLDED_GROUPS_KEY}");if(folded)document.documentElement.dataset.folded=","+folded+","}catch{}`;

/** Runs before the first paint, so that nothing changes its size after it. */
export const SETTINGS_SCRIPT = [
  setBeforePaint(DENSITY_COOKIE, "compact"),
  setBeforePaint(SIDEBAR_COOKIE, "collapsed"),
  SET_FOLDED_GROUPS,
].join(";");
