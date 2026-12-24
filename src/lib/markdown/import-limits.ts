export type ImportFile = { path: string; text: string };

export const MAX_IMPORT_FILES = 500;
/** All files together, in characters. */
export const MAX_IMPORT_LENGTH = 5_000_000;
/** With the folders, which are pages too. */
export const MAX_IMPORT_PAGES = 2000;
/** The size of all pages when they are sent, in bytes. */
export const MAX_IMPORT_SIZE = 20_000_000;

export const PAGE_FILE = /\.(md|markdown|txt)$/i;
