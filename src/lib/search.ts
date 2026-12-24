export const SEARCH_MAX_LENGTH = 200;

/** Splits the text of a search into the words a task must contain. */
export function getSearchWords(query: unknown): string[] {
  if (typeof query !== "string") {
    return [];
  }
  // PostgreSQL rejects null characters, so control characters separate words.
  const words = query.slice(0, SEARCH_MAX_LENGTH).split(/[\s\p{Cc}]+/u);
  return [...new Set(words.filter(Boolean))];
}
