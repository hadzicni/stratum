/**
 * How much of the sheet a view takes: all of it, room for a column next to the text of a
 * page, or only a column of text. Each has the addresses it is for.
 */
const FRAMES = [
  ["wide", "^/(board|week|month|year|lists/[^/]+|projects/[^/]+)/?$"],
  ["page", "^/pages/"],
  [
    "text",
    "^/(admin|completed|profile|projects|search|settings|trash|week)(/|$)",
  ],
] as const;

type Frame = (typeof FRAMES)[number][0];

/** Returns undefined for what is outside of the app, such as the sign-in. */
export const getFrame = (path: string): Frame | undefined =>
  FRAMES.find(([, pattern]) => new RegExp(pattern).test(path))?.[0];

/** Does the same before the first paint. The styles ask for it on `<html>`. */
export const SET_FRAME = `for(const [frame,path] of ${JSON.stringify(FRAMES)})if(new RegExp(path).test(location.pathname)){document.documentElement.dataset.frame=frame;break}`;
