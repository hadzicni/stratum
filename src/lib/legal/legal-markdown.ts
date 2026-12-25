import type { JSONContent } from "@tiptap/core";

import { LEGAL_TEXTS, type LegalKind } from "@/lib/legal/legal";
import { pageFromMarkdown } from "@/lib/markdown/from-markdown";
import { pageToMarkdown } from "@/lib/markdown/to-markdown";

// The title is always the same, so an admin does not write it. The levels of the
// headings still count from it, or they would change each time a text is published.

/** Reads a legal text from Markdown. Null if there is nothing in it. */
export const legalFromMarkdown = (
  kind: LegalKind,
  text: string,
): JSONContent | null => {
  const { title } = LEGAL_TEXTS[kind];
  return pageFromMarkdown(`# ${title}\n\n${text}`, title).content;
};

/** Writes a legal text as Markdown. */
export function legalToMarkdown(kind: LegalKind, content: JSONContent): string {
  const none = () => undefined;
  return pageToMarkdown(
    { title: LEGAL_TEXTS[kind].title, icon: null, content },
    { getTask: none, getPage: none, getTaskTitle: none, getFile: none },
  ).replace(/^# .*\n+/, "");
}
