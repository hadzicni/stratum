const URL_PATTERN = /https?:\/\/[^\s<>"]+/gi;
// Punctuation that usually ends the sentence and not the address.
const TRAILING_PUNCTUATION = /[.,;:!?'\])]+$/;

type TextPart = { text: string; href?: string };

/** Splits a text into plain parts and web links. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = trimUrl(match[0]);
    if (!URL.canParse(url)) {
      continue;
    }
    if (match.index > end) {
      parts.push({ text: text.slice(end, match.index) });
    }
    parts.push({ text: url, href: url });
    end = match.index + url.length;
  }
  if (end < text.length) {
    parts.push({ text: text.slice(end) });
  }
  return parts;
}

function trimUrl(url: string): string {
  const trimmed = url.replace(TRAILING_PUNCTUATION, "");
  // Keeps addresses such as https://en.wikipedia.org/wiki/Stratum_(geology).
  return url[trimmed.length] === ")" && trimmed.includes("(")
    ? `${trimmed})`
    : trimmed;
}
