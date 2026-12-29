import type { JSONContent } from "@tiptap/core";

import { getDefaultWidth } from "@/lib/editor/blocks/file-attributes";
import {
  FILE_NAME_HEADER,
  formatSize,
  MAX_FILE_BYTES,
  type StoredFile,
} from "@/lib/files/files";
import { readImage } from "@/lib/files/read-image";

/** Says why a file was not added, in words for the user. */
export class UploadError extends Error {}

/** Sends a file to the server. Fails with an `UploadError`. */
export async function uploadFile(
  name: string,
  file: Blob,
): Promise<StoredFile> {
  if (file.size > MAX_FILE_BYTES) {
    throw new UploadError(
      `"${name}" is too large. A file can take up to ${formatSize(MAX_FILE_BYTES)}.`,
    );
  }
  let body: ArrayBuffer;
  try {
    // Fails for a folder.
    body = await file.arrayBuffer();
  } catch {
    throw new UploadError(`"${name}" could not be read.`);
  }
  if (body.byteLength === 0) {
    throw new UploadError(`"${name}" is empty.`);
  }
  let response: Response;
  try {
    response = await fetch("/api/files", {
      method: "POST",
      body,
      // To the sign-in, for someone who has signed out in another tab.
      redirect: "manual",
      headers: {
        "Content-Type": "application/octet-stream",
        [FILE_NAME_HEADER]: encodeURIComponent(name.toWellFormed()),
      },
    });
  } catch {
    throw new UploadError(
      `"${name}" was not added. Check your connection and try again.`,
    );
  }
  if (response.type === "opaqueredirect") {
    throw new UploadError(`"${name}" was not added. You are signed out.`);
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new UploadError(
      `"${name}" was not added. ${result.error ?? "Try again."}`,
    );
  }
  return result;
}

/** The images that were added in this tab, which do not have to be loaded again. */
const addedImages = new Map<string, string>();

export const getAddedImage = (id: string) => addedImages.get(id);

/**
 * Makes the block that shows a stored file: an image if the browser can show it. Unless it
 * is shown right away, the browser does not have to remember it.
 */
export async function toFileBlock(
  { id, name, size, type }: StoredFile,
  file: Blob,
  { asFile = false, isShown = true } = {},
): Promise<JSONContent> {
  if (type && !asFile) {
    try {
      const { src, naturalWidth, naturalHeight } = await readImage(file);
      if (isShown) {
        addedImages.set(id, src);
      } else {
        URL.revokeObjectURL(src);
      }
      return {
        type: "image",
        attrs: {
          id,
          alt: "",
          caption: "",
          width: getDefaultWidth(naturalWidth, naturalHeight),
          naturalWidth,
          naturalHeight,
        },
      };
    } catch {
      // Broken, but the user may still want to keep it.
    }
  }
  return { type: "file", attrs: { id, name, size } };
}
