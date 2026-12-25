import { createTypedQuery } from "@/lib/editor/menus/typed-query";

export const LINK_OPENING = "[[";

/** Notices when "[[" is typed, to offer pages to link to. */
export const linkQuery = createTypedQuery({
  name: "linkMenu",
  opening: LINK_OPENING,
  start: /(\[\[[^[\]\n]*)$/,
  end: /^\s|[[\]\n]|\s\s/,
  maxLength: 80,
});
