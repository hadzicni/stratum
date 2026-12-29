import type { Image, Link, PhrasingContent } from "mdast";

import { isImageWidth } from "@/lib/editor/blocks/file-attributes";

const HTML_MARKS: Record<string, "strong" | "emphasis" | "delete"> = {
  strong: "strong",
  b: "strong",
  em: "emphasis",
  i: "emphasis",
  del: "delete",
  s: "delete",
};

/** The formats that Markdown has no signs for. */
export const HTML_ONLY_MARKS: Record<string, string> = {
  u: "underline",
  mark: "highlight",
};

/** Reads formatted text from HTML, which Markdown leaves as it is. */
export function parseHtml(value: string): PhrasingContent[] {
  const result: PhrasingContent[] = [];
  const open = [{ name: "", children: result }];
  for (const part of value.split(/(<\/?[a-z][^<>]*>)/i)) {
    const { children } = open.at(-1)!;
    const tag = /^<(\/?)([a-z]\w*)/i.exec(part);
    if (!tag) {
      const text = stripTags(part);
      const isCode = open.some(({ name }) => name === "code");
      children.push({ type: isCode ? "inlineCode" : "text", value: text });
      continue;
    }
    const name = tag[2].toLowerCase();
    if (tag[1]) {
      const at = open.findLastIndex((element) => element.name === name);
      if (at > 0) {
        open.length = at;
        if (HTML_ONLY_MARKS[name]) {
          open.at(-1)!.children.push({ type: "html", value: `</${name}>` });
        }
        continue;
      }
    } else if (HTML_ONLY_MARKS[name]) {
      children.push({ type: "html", value: `<${name}>` });
      open.push({ name, children });
      continue;
    } else if (HTML_MARKS[name] || name === "a" || name === "code") {
      const inside: PhrasingContent[] = [];
      if (HTML_MARKS[name]) {
        children.push({ type: HTML_MARKS[name], children: inside });
      } else if (name === "a") {
        const url = /\shref="([^"]*)"/i.exec(part)?.[1] ?? "";
        children.push({
          type: "link",
          url: decodeEntities(url),
          children: inside as Link["children"],
        });
      }
      open.push({ name, children: name === "code" ? children : inside });
      continue;
    }
    children.push({ type: "text", value: " " });
  }
  return result;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
};

const decodeEntities = (value: string) =>
  value.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name) => ENTITIES[name]);

export const withoutComments = (value: string) =>
  value.replace(/<!--[^]*?(?:-->|$)/g, "");

const stripTags = (value: string) =>
  decodeEntities(withoutComments(value).replace(/<\/?[a-z][^<>]*>/gi, " "));

export const stripHtml = (value: string) =>
  stripTags(value).replace(/\s+/g, " ").trim();

export const IMAGE_TAG = /(<img\b[^<>]*>)/i;

/** Reads an image from HTML, where it can have a width. */
export function readImageTag(tag: string): (Image & { width?: number }) | null {
  const get = (name: string) =>
    decodeEntities(
      new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i")
        .exec(tag)
        ?.slice(1)
        .find((value) => value !== undefined) ?? "",
    );
  const url = get("src");
  const width = Number(/^(\d{2,3})%$/.exec(get("width"))?.[1]);
  return IMAGE_TAG.test(tag) && url
    ? {
        type: "image",
        url,
        alt: get("alt"),
        title: get("title"),
        ...(isImageWidth(width) && { width }),
      }
    : null;
}
