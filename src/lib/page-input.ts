import { parseText, type TextResult } from "./task-input";

export const MAX_PAGE_TITLE_LENGTH = 200;

/** Puts a title on one line without spaces around it. */
export const normalizeTitle = (title: string) =>
  title.replace(/\s+/g, " ").trim();

/** Validates the title of a page, which may be empty. */
export function parsePageTitle(value: unknown): TextResult {
  return parseText(
    typeof value === "string" ? normalizeTitle(value) : value,
    MAX_PAGE_TITLE_LENGTH,
  );
}

// Built from a string because the compile target does not know the "v" flag.
const EMOJI_PATTERN = new RegExp("^\\p{RGI_Emoji}$", "v");

/** Returns a single emoji, or null for anything else. */
export function parseEmoji(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 32) {
    return null;
  }
  const text = value.trim();
  // Some keyboards leave out the selector that asks for the colorful form.
  return (
    [text, `${text}\uFE0F`].find((emoji) => EMOJI_PATTERN.test(emoji)) ?? null
  );
}
