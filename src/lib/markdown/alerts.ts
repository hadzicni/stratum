import { CALLOUT_ICON } from "@/lib/editor/extensions";
import { findPageIcon } from "@/lib/pages/page-icons";

// In Markdown, a callout is a quote that starts with a word such as "[!NOTE]". Many apps
// know these five. For any other icon, the word is its ID.
const ICONS = new Map([
  ["note", "information"],
  ["tip", CALLOUT_ICON],
  ["important", "important"],
  ["warning", "warning"],
  ["caution", "stop"],
]);
const WORDS = new Map([...ICONS].map(([word, icon]) => [icon, word]));

/** Returns the word for the icon of a callout. */
export const toAlert = (icon: string): string =>
  WORDS.get(icon)?.toUpperCase() ?? icon;

/** Returns the icon for a word, which may be one that only another app knows. */
export function fromAlert(word: string): string {
  const id = word.toLowerCase();
  return ICONS.get(id) ?? findPageIcon(id)?.id ?? CALLOUT_ICON;
}
