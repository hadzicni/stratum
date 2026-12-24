import { splitAtWords } from "@/lib/search";

/** Marks the words of a search in a text. */
export function HighlightedText({
  text,
  words,
}: {
  text: string;
  words: string[];
}) {
  return splitAtWords(text, words).map(({ text, match }, index) =>
    match ? (
      <mark key={index} className="bg-transparent font-semibold text-inherit">
        {text}
      </mark>
    ) : (
      text
    ),
  );
}
