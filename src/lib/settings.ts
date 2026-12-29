import { SET_ARRIVING } from "@/lib/auth/arrival";
import type { Clock } from "@/lib/dates/today";
import type { FirstDay } from "@/lib/dates/week";
import { ARRANGE_BY, type Arrangement } from "@/lib/tasks/arrangement";
import { SET_FRAME } from "@/lib/view-frame";

/*
 * How the app looks and where it starts belongs to the device, like the theme:
 * a phone can start with the week and a desktop with the board. So it is in
 * cookies, which are known before anything is shown.
 */
export const DENSITY_COOKIE = "density";
export const START_COOKIE = "start";
export const FIRST_DAY_COOKIE = "first-day";
export const CLOCK_COOKIE = "clock";
export const SIDEBAR_COOKIE = "sidebar";
export const SORT_COOKIE = "sort";
export const GROUP_COOKIE = "group";

/** The longest time browsers keep a cookie. */
export const SETTINGS_MAX_AGE = 60 * 60 * 24 * 400;

export const DENSITIES = ["comfortable", "compact"] as const;
export type Density = (typeof DENSITIES)[number];

export const START_VIEWS = ["board", "week", "month", "year"] as const;
export type StartView = (typeof START_VIEWS)[number];

export const FIRST_DAYS = ["monday", "sunday", "saturday"] as const;
export type FirstDayName = (typeof FIRST_DAYS)[number];

export const CLOCKS = ["24h", "12h"] as const satisfies Clock[];

/** Changed with a button in the sidebar, not in the settings. */
export const SIDEBARS = ["open", "collapsed"] as const;
export type SidebarWidth = (typeof SIDEBARS)[number];

export type Settings = {
  density: Density;
  start: StartView;
  firstDay: FirstDayName;
  clock: Clock;
};

/** The settings that change how dates are written. */
export type DatePreferences = { firstDay: FirstDay; clock: Clock };

/** Falls back to the first value for anything unknown. */
function oneOf<T extends string>(values: readonly T[], value: unknown): T {
  return values.find((known) => known === value) ?? values[0];
}

export function parseSettings(input: {
  [name in keyof Settings]?: unknown;
}): Settings {
  return {
    density: oneOf(DENSITIES, input.density),
    start: oneOf(START_VIEWS, input.start),
    firstDay: oneOf(FIRST_DAYS, input.firstDay),
    clock: oneOf(CLOCKS, input.clock),
  };
}

const WEEKDAY_OF: Record<FirstDayName, FirstDay> = {
  sunday: 0,
  monday: 1,
  saturday: 6,
};

export const toDatePreferences = ({
  firstDay,
  clock,
}: Settings): DatePreferences => ({ firstDay: WEEKDAY_OF[firstDay], clock });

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
  SET_FRAME,
  SET_ARRIVING,
].join(";");
