const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const MAX_LINK_LENGTH = 2000;

/** Whether a link is complete and cannot run code when it is opened. */
export function isSafeLink(href: unknown): href is string {
  if (
    typeof href !== "string" ||
    href.length > MAX_LINK_LENGTH ||
    /[\s\p{Cc}]/u.test(href)
  ) {
    return false;
  }
  // The URL parser also accepts "https:example.com" and similar shortcuts.
  if (/^https?:/i.test(href) && !/^https?:\/\/[^/]/i.test(href)) {
    return false;
  }
  try {
    return SAFE_PROTOCOLS.has(new URL(href).protocol);
  } catch {
    return false;
  }
}

/** Turns what a user typed into a link, for example "example.com". */
export function parseLink(input: string): string | null {
  const text = input.trim();
  if (isSafeLink(text)) {
    return text;
  }
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(text)) {
    return isSafeLink(`mailto:${text}`) ? `mailto:${text}` : null;
  }
  // Anything else with a scheme, such as "javascript:", is not a web address.
  if (/^[^\s/?#:]+\.[^\s/?#:]+(:\d+)?([/?#]|$)/.test(text)) {
    return isSafeLink(`https://${text}`) ? `https://${text}` : null;
  }
  return null;
}
