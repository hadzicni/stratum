/** The size of one file in bytes. The database checks it too. */
export const MAX_FILE_BYTES = 10_000_000;
/** What all files of an account may take, in bytes. */
export const MAX_ACCOUNT_BYTES = 500_000_000;
export const MAX_FILE_NAME_LENGTH = 200;

/** The header with the name of a file that is sent, encoded like an address. */
export const FILE_NAME_HEADER = "x-file-name";

/** What the server knows about a file it has stored. */
export type StoredFile = {
  id: string;
  name: string;
  size: number;
  /** Set for an image that browsers can show, by what is in it. */
  type: ImageType | null;
};

export const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type ImageType = (typeof IMAGE_TYPES)[number];

export const getFileHref = (id: string) => `/api/files/${id}`;

/**
 * Finds out whether these are the bytes of an image, whatever its name says. Anything
 * else, such as SVG, could contain a script and is never shown.
 */
export function getImageType(bytes: Uint8Array): ImageType | null {
  const start = String.fromCharCode(...bytes.subarray(0, 12));
  if (start.startsWith("\xff\xd8\xff")) {
    return "image/jpeg";
  }
  if (start.startsWith("\x89PNG\r\n\x1a\n")) {
    return "image/png";
  }
  if (/^GIF8[79]a/.test(start)) {
    return "image/gif";
  }
  return /^RIFF[^]{4}WEBP/.test(start) ? "image/webp" : null;
}

/** Makes a name that can be shown and saved, without folders. */
export function toStoredName(name: string): string {
  const [, base, extension] = /^([^]*?)(\.[^.\s]{1,16})?$/.exec(
    name
      .toWellFormed()
      .normalize("NFC")
      .replace(/[\p{Cc}\p{Bidi_Control}\\/]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim(),
  )!;
  // What kind of file it is stays at the end of a long name.
  return (
    [...base]
      .slice(0, MAX_FILE_NAME_LENGTH - [...(extension ?? "")].length)
      .join("") + (extension ?? "") || "File"
  );
}

/** Reads the name from the header. Null if it is none. */
export function parseFileName(header: string | null): string | null {
  if (!header) {
    return null;
  }
  try {
    return toStoredName(decodeURIComponent(header));
  } catch {
    return null;
  }
}

const UNITS = ["bytes", "KB", "MB"];

/** Writes a size such as "340 KB" or "1.2 MB". */
export function formatSize(bytes: number): string {
  let size = bytes;
  let unit = 0;
  // Not "1000 KB", which 999,999 bytes would be otherwise.
  while (Math.round(size) >= 1000 && unit < UNITS.length - 1) {
    size /= 1000;
    unit += 1;
  }
  const digits = unit > 0 && size < 9.95 ? 1 : 0;
  return `${size.toFixed(digits).replace(".0", "")} ${bytes === 1 ? "byte" : UNITS[unit]}`;
}
