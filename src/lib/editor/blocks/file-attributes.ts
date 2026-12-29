import { MAX_FILE_BYTES, MAX_FILE_NAME_LENGTH } from "@/lib/files/files";

/*
 * What the blocks of images and files can have. It is apart from the blocks, so that what
 * only sends a file does not load the whole editor.
 */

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
