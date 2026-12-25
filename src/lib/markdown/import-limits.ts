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
/** So few that all of their IDs can be sent back to undo it. */
export const MAX_IMPORT_TASKS = 20_000;
/** The size of everything when it is sent, in bytes. */
export const MAX_IMPORT_SIZE = 20_000_000;

export const PAGE_FILE = /\.(md|markdown|txt)$/i;
