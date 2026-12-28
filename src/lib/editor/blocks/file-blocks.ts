import { Node, type Command } from "@tiptap/core";
import type { Node as ProseMirrorNode, NodeType } from "@tiptap/pm/model";

import {
  getFileHref,
  MAX_FILE_BYTES,
  MAX_FILE_NAME_LENGTH,
  toStoredName,
} from "@/lib/files/files";
import { isId } from "@/lib/id";

/** How much of the width of the text an image can take, in percent. */
export const IMAGE_WIDTHS = [25, 50, 75, 100] as const;
export const MAX_ALT_LENGTH = 500;
const MAX_IMAGE_SIDE = 100_000;

export const isImageWidth = (value: unknown) =>
  IMAGE_WIDTHS.some((width) => width === value);

/** One from a phone held upright would not fit on the screen otherwise. */
export const getDefaultWidth = (naturalWidth: number, naturalHeight: number) =>
  naturalHeight > naturalWidth ? 50 : 100;

/** The width or height of an image in pixels. */
export const isImageSide = (value: unknown) =>
  Number.isInteger(value) &&
  Number(value) >= 1 &&
  Number(value) <= MAX_IMAGE_SIDE;

/** Whether it can be the description or the caption of an image. */
export const isAlt = (value: unknown) =>
  typeof value === "string" && [...value].length <= MAX_ALT_LENGTH;

export const toAlt = (text: string) =>
  [...text.replace(/\s+/g, " ").trim()].slice(0, MAX_ALT_LENGTH).join("");

export const isFileName = (value: unknown) =>
  typeof value === "string" &&
  value !== "" &&
  [...value].length <= MAX_FILE_NAME_LENGTH;

export const isFileSize = (value: unknown) =>
  Number.isInteger(value) &&
  Number(value) >= 1 &&
  Number(value) <= MAX_FILE_BYTES;

const getNumber = (element: HTMLElement, name: string) =>
  Number(element.getAttribute(name));

/** An image that the user added. The block has all it takes to leave room for it. */
export const ImageBlock = Node.create({
  name: "image",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-file"),
        renderHTML: ({ id }) => ({ "data-file": id, src: getFileHref(id) }),
      },
      alt: {
        default: "",
        parseHTML: (element) => toAlt(element.getAttribute("alt") ?? ""),
      },
      /** What is below it, for everyone to read. */
      caption: {
        default: "",
        parseHTML: (element) =>
          toAlt(element.getAttribute("data-caption") ?? ""),
        renderHTML: ({ caption }) =>
          caption ? { "data-caption": caption } : {},
      },
      width: {
        default: 100,
        parseHTML: (element) => {
          const width = getNumber(element, "data-width");
          return isImageWidth(width) ? width : 100;
        },
        renderHTML: ({ width }) => ({ "data-width": width }),
      },
      naturalWidth: {
        default: null,
        parseHTML: (element) => getNumber(element, "width"),
        renderHTML: ({ naturalWidth }) => ({ width: naturalWidth }),
      },
      naturalHeight: {
        default: null,
        parseHTML: (element) => getNumber(element, "height"),
        renderHTML: ({ naturalHeight }) => ({ height: naturalHeight }),
      },
    };
  },
  parseHTML() {
    return [
      {
        // Those of other sites stay there.
        tag: "img[data-file]",
        getAttrs: (element) =>
          isId(element.getAttribute("data-file")) &&
          isImageSide(getNumber(element, "width")) &&
          isImageSide(getNumber(element, "height"))
            ? null
            : false,
      },
    ];
  },
  renderHTML: ({ HTMLAttributes }) => ["img", HTMLAttributes],
});

/** Any other file, which can only be saved. */
export const FileBlock = Node.create({
  name: "file",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-file"),
        renderHTML: ({ id }) => ({ "data-file": id }),
      },
      name: {
        default: "",
        parseHTML: (element) => toStoredName(element.textContent),
        rendered: false,
      },
      size: {
        default: null,
        parseHTML: (element) => getNumber(element, "data-size"),
        renderHTML: ({ size }) => ({ "data-size": size }),
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "div[data-file]",
        getAttrs: (element) =>
          isId(element.getAttribute("data-file")) &&
          isFileSize(getNumber(element, "data-size"))
            ? null
            : false,
      },
    ];
  },
  renderHTML: ({ node: { attrs }, HTMLAttributes }) => [
    "div",
    HTMLAttributes,
    ["a", { href: getFileHref(attrs.id), download: attrs.name }, attrs.name],
  ],
});

/** Sent to the text of a page to ask the user for files. Its detail is the kind. */
export const CHOOSE_FILES = "choosefiles";

export type FileKind = "image" | "file";

/** Asks for files, which `FileUploads` then puts where the cursor is. */
export const chooseFiles =
  (kind: FileKind): Command =>
  ({ editor }) =>
    editor.view.dom.dispatchEvent(
      new CustomEvent<FileKind>(CHOOSE_FILES, { detail: kind }),
    );

const isClosedToggle = ({ type, attrs }: ProseMirrorNode) =>
  type.name === "toggle" && !attrs.open;

/**
 * Finds the place for a new block at a position in the text: before an empty line, where
 * the user can go on writing, and after any other. Around it, there may be a list or a
 * table, where the block cannot be.
 */
export function findBlockPlace(
  doc: ProseMirrorNode,
  pos: number,
  type: NodeType,
): number {
  const $pos = doc.resolve(Math.min(pos, doc.content.size));
  const { parent, depth } = $pos;
  if (
    !parent.isTextblock &&
    !isClosedToggle(parent) &&
    parent.canReplaceWith($pos.index(), $pos.index(), type)
  ) {
    return $pos.pos;
  }
  for (let level = depth; level > 0; level -= 1) {
    const around = $pos.node(level - 1);
    const index = $pos.index(level - 1);
    const isEmptyLine =
      level === depth && parent.isTextblock && parent.content.size === 0;
    if (isClosedToggle(around)) {
      continue;
    }
    if (isEmptyLine && around.canReplaceWith(index, index, type)) {
      return $pos.before(level);
    }
    if (around.canReplaceWith(index + 1, index + 1, type)) {
      return $pos.after(level);
    }
  }
  return doc.content.size;
}
