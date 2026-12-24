export type ImportFile = { path: string; text: string };

export const MAX_IMPORT_FILES = 500;
/** All files together, in characters. */
export const MAX_IMPORT_LENGTH = 5_000_000;

export const PAGE_FILE = /\.(md|markdown|txt)$/i;
