import { createTypedQuery } from "@/lib/editor/menus/typed-query";
import { isInTable } from "@/lib/editor/table";

/** Notices when "/" is typed at the start of a word, to offer blocks. */
export const slashQuery = createTypedQuery({
  name: "slashMenu",
  opening: "/",
  start: /(?:^|\s)(\/[^\s/]*)$/,
  end: /^\s|\n|\s\s/,
  maxLength: 24,
  // A cell only has text.
  isAllowed: ($pos) => !isInTable($pos),
});
