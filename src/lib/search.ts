export const SEARCH_MAX_LENGTH = 200;

/** Splits the text of a search into the words a result must contain. */
export function getSearchWords(query: unknown): string[] {
  if (typeof query !== "string") {
    return [];
  }
  // PostgreSQL rejects null characters, so control characters separate words.
  const words = query.slice(0, SEARCH_MAX_LENGTH).split(/[\s\p{Cc}]+/u);
  return [...new Set(words.filter(Boolean))];
}

/** The pattern that finds a word with `ilike`. */
export const toLikePattern = (word: string) =>
  `%${word.replace(/[\\%_]/g, "\\$&")}%`;

export const containsWords = (text: string, words: string[]) => {
  const lower = text.toLowerCase();
  return words.every((word) => lower.includes(word.toLowerCase()));
};

/** Finds what contains all words in its name, names that start with them first. */
export function findByName<T>(
  items: readonly T[],
  words: string[],
  getName: (item: T) => string,
): T[] {
  if (words.length === 0) {
    return [];
  }
  const start = words[0].toLowerCase();
  const [first, rest] = [true, false].map((starts) =>
    items.filter((item) => {
      const name = getName(item);
      return (
        containsWords(name, words) &&
        name.toLowerCase().startsWith(start) === starts
      );
    }),
  );
  return [...first, ...rest];
}

/** Splits a text at the words of a search, so that they can be marked. */
export function splitAtWords(
  text: string,
  words: string[],
): { text: string; match: boolean }[] {
  if (words.length === 0) {
    return [{ text, match: false }];
  }
  const pattern = [...words]
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"))
    .join("|");
  return text
    .split(new RegExp(`(${pattern})`, "iu"))
    .map((part, index) => ({ text: part, match: index % 2 === 1 }))
    .filter((part) => part.text);
}
