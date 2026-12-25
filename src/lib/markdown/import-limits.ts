/** A file next to the pages, which is only read when a page has it. */
export type Attachment = {
  name: string;
  size: number;
  read: () => Promise<Blob>;
};

export type ImportFile = {
  path: string;
  text: string;
  /** What the links in it can lead to, by the path. */
  attachments?: ReadonlyMap<string, Attachment>;
};

export const MAX_IMPORT_FILES = 500;
/** All files together, in characters. */
export const MAX_IMPORT_LENGTH = 5_000_000;
/** With the folders, which are pages too. */
export const MAX_IMPORT_PAGES = 2000;
/** The size of all pages when they are sent, in bytes. */
export const MAX_IMPORT_SIZE = 20_000_000;

export const PAGE_FILE = /\.(md|markdown|txt)$/i;
