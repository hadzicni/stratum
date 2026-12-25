/**
 * The files that are pasted or dropped. None if there is a text as well, since apps such
 * as Word and Excel add an image of what was copied.
 */
export function getFiles(data: DataTransfer): File[] {
  const files = [...data.files];
  if (files.length === 0 || !hasText(data.getData("text/html"))) {
    return files;
  }
  return [];
}

/** An image that was copied from a site is only its address in HTML. */
export const hasText = (html: string): boolean =>
  html
    .replace(/<!--[^]*?-->|<(style|script|title)\b[^]*?<\/\1>/gi, "")
    .replace(/<[^>]*>|&nbsp;/gi, "")
    .trim() !== "";
