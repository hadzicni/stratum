import { toAlt } from "@/lib/editor/blocks/file-attributes";

/** What a site says about one of its pages. Both can be empty. */
export type LinkPreview = { title: string; description: string };

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  bull: "•",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  copy: "©",
  reg: "®",
  trade: "™",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  Auml: "Ä",
  Ouml: "Ö",
  Uuml: "Ü",
  szlig: "ß",
  eacute: "é",
  egrave: "è",
  agrave: "à",
};

const decode = (text: string) =>
  text.replace(
    /&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z]{2,6}));/gi,
    (all, hex, decimal, name) => {
      const code = hex ? parseInt(hex, 16) : decimal ? Number(decimal) : null;
      if (code === null) {
        return NAMED[name] ?? all;
      }
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
    },
  );

const getAttribute = (tag: string, name: string) =>
  new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i")
    .exec(tag)
    ?.slice(1)
    .find((value) => value !== undefined) ?? "";

/** Reads what the head of a page says about it. */
export function readPreview(html: string): LinkPreview {
  const values = new Map<string, string>();
  // A tag never goes on after the next "<", so that this stays fast with any text.
  for (const [tag] of html.matchAll(/<meta\b[^<>]*>/gi)) {
    const name = (
      getAttribute(tag, "property") || getAttribute(tag, "name")
    ).toLowerCase();
    const value = toAlt(decode(getAttribute(tag, "content")));
    if (name && value && !values.has(name)) {
      values.set(name, value);
    }
  }
  const title = /<title\b[^<>]*>([^<]*)/i.exec(html)?.[1] ?? "";
  return {
    title:
      values.get("og:title") ??
      (toAlt(decode(title)) || (values.get("twitter:title") ?? "")),
    description:
      values.get("og:description") ??
      values.get("description") ??
      values.get("twitter:description") ??
      "",
  };
}
