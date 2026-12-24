/** How many are kept for each user. */
export const MAX_RECENT = 40;
export const MAX_RECENT_ITEM_LENGTH = 100;

/** Checks the ID or name of something the user opened or chose. */
export function parseRecentItem(value: unknown): string | null {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_RECENT_ITEM_LENGTH &&
    !value.includes("\0")
    ? value
    : null;
}
