import { createTypedQuery } from "@/lib/editor/typed-query";

/** Notices when "/" is typed at the start of a word, to offer blocks. */
export const slashQuery = createTypedQuery({
  name: "slashMenu",
  opening: "/",
  start: /(?:^|\s)(\/[^\s/]*)$/,
  end: /^\s|\n|\s\s/,
  maxLength: 24,
});
