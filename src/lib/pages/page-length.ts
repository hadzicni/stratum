import type { Node } from "@tiptap/pm/model";

const WORD = /[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu;
const WORDS_PER_MINUTE = 230;

/** Counts the words of a page, with the titles that it links to. */
export function countWords(doc: Node): number {
  const text = doc.textBetween(
    0,
    doc.content.size,
    "\n",
    ({ attrs, isInline }) => (isInline && attrs.title) || " ",
  );
  return text.match(WORD)?.length ?? 0;
}

/** Says how long a page is, such as "1,250 words, 5 min to read". */
export function describeLength(words: number): string {
  const minutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));
  return `${words.toLocaleString("en")} ${words === 1 ? "word" : "words"}, ${minutes} min to read`;
}
