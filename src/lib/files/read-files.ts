import type { Unzipped, UnzipFileInfo } from "fflate";

import { MAX_ACCOUNT_BYTES } from "@/lib/files/files";
import {
  MAX_IMPORT_FILES,
  MAX_IMPORT_LENGTH,
  PAGE_FILE,
  type Attachment,
  type ImportFile,
} from "@/lib/markdown/import-limits";
import { FILES_FOLDER, normalizePath } from "@/lib/markdown/paths";

/** Files and folders as dropped, which can only be asked for right away. */
export function getDropped(data: DataTransfer): () => Promise<File[]> {
  const reads = [...data.items].map((item) => {
    const entry = item.webkitGetAsEntry();
    const file = entry ? null : item.getAsFile();
    return () => (entry ? readEntry(entry) : file ? [file] : []);
  });
  return async () => (await Promise.all(reads.map((read) => read()))).flat();
}

async function readEntry(entry: FileSystemEntry): Promise<File[]> {
  if (entry.name.startsWith(".")) {
    return [];
  }
  if (isDirectory(entry)) {
    const reader = entry.createReader();
    const files: File[] = [];
    // It only returns some of them each time.
    for (;;) {
      const entries = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject),
      );
      if (entries.length === 0) {
        return files;
      }
      files.push(...(await Promise.all(entries.map(readEntry))).flat());
    }
  }
  const file = await new Promise<File>((resolve, reject) =>
    (entry as FileSystemFileEntry).file(resolve, reject),
  );
  paths.set(file, entry.fullPath.slice(1));
  return [file];
}

const isDirectory = (
  entry: FileSystemEntry,
): entry is FileSystemDirectoryEntry => entry.isDirectory;

/** Where files were in the folder that was dropped. */
const paths = new WeakMap<File, string>();

const isHidden = (path: string) => /(^|\/)(\.|__MACOSX\/)/.test(path);

const isPage = (path: string) => PAGE_FILE.test(path) && !isHidden(path);

const isArchive = (path: string) => /\.zip$/i.test(path) && !isHidden(path);

// No character takes more bytes than this.
const MAX_BYTES = MAX_IMPORT_LENGTH * 4;
export const TOO_MUCH = "This is too much at once. Import a part of it first.";

class TooMuchError extends Error {}

type Entry = { path: string; size: number };

/** Files that belong together, of which only some are read. */
type Source<T extends Entry = Entry> = {
  entries: T[];
  read: (entries: T[]) => Promise<Uint8Array<ArrayBuffer>[]>;
};

/** Reads the texts among files, also those in archives. */
export async function readFiles(
  files: File[],
): Promise<ImportFile[] | { error: string }> {
  const loose = files.map((file) => ({
    path: paths.get(file) ?? file.name,
    size: file.size,
    file,
  }));
  const texts: ImportFile[] = [];
  let name = "";
  try {
    texts.push(
      ...(await readSource({
        entries: loose.filter(({ path }) => !isArchive(path)),
        read: (entries) =>
          Promise.all(
            entries.map(async ({ file }) => {
              try {
                return new Uint8Array(await file.arrayBuffer());
              } catch (error) {
                name = file.name;
                throw error;
              }
            }),
          ),
      })),
    );
    for (const { file } of loose.filter(({ path }) => isArchive(path))) {
      name = file.name;
      const archive = new Uint8Array(await file.arrayBuffer());
      texts.push(...(await readSource(await openArchive(archive))));
    }
    checkSize(texts);
  } catch (error) {
    return {
      error:
        error instanceof TooMuchError
          ? TOO_MUCH
          : `"${name}" could not be read.`,
    };
  }
  return texts.length > 0
    ? texts
    : { error: "There is no Markdown in these files." };
}

function checkSize(texts: ImportFile[]) {
  const length = texts.reduce((sum, { text }) => sum + text.length, 0);
  if (length > MAX_IMPORT_LENGTH || texts.length > MAX_IMPORT_FILES) {
    throw new TooMuchError();
  }
}

const getSize = (entries: Entry[]) =>
  entries.reduce((sum, { size }) => sum + size, 0);

/**
 * Reads the texts of a source, and none if they are too large for the memory. Some apps
 * put an export into archives inside another one, which then share their other files.
 */
async function readSource<T extends Entry>(
  { entries, read }: Source<T>,
  attachments = new Map<string, Attachment>(),
  inside = false,
): Promise<ImportFile[]> {
  const isStored = await findStored({ entries, read });
  const pages = entries.filter(({ path }) => isPage(path) && !isStored(path));
  if (getSize(pages) > MAX_BYTES) {
    throw new TooMuchError();
  }
  for (const entry of entries) {
    const path = normalizePath(entry.path);
    if (
      !isHidden(path) &&
      !entry.path.endsWith("/") &&
      !attachments.has(path)
    ) {
      attachments.set(path, {
        name: path.slice(path.lastIndexOf("/") + 1),
        size: entry.size,
        read: async () => new Blob(await read([entry])),
      });
    }
  }
  const decoder = new TextDecoder();
  const bytes = await read(pages);
  const texts: ImportFile[] = pages.map(({ path }, index) => ({
    path,
    text: decoder.decode(bytes[index]),
    attachments,
  }));
  const archives = inside
    ? []
    : entries.filter(({ path }) => isArchive(path) && !isStored(path));
  if (getSize(archives) > MAX_ACCOUNT_BYTES) {
    throw new TooMuchError();
  }
  for (const archive of archives) {
    const [bytes] = await read([archive]);
    const source = await openArchive(bytes);
    texts.push(...(await readSource(source, attachments, true)));
    checkSize(texts);
  }
  return texts;
}

/**
 * An export has the files of its pages in a folder. Those that could be pages, such as
 * "notes.txt", are not.
 */
async function findStored<T extends Entry>({
  entries,
  read,
}: Source<T>): Promise<(path: string) => boolean> {
  const pages = entries.filter(({ path }) => isPage(path));
  const [folder, root = ""] =
    pages
      .map(({ path }) => STORED.exec(path))
      .find((match) => match && !/(^|\/)(pages|templates)\//.test(match[0])) ??
    [];
  if (folder === undefined) {
    return () => false;
  }
  const isInside = (path: string) => path.startsWith(folder);
  const others = pages.filter(({ path }) => !isInside(path));
  const names = others.map(({ path }) =>
    path.startsWith(root) ? path.slice(root.length) : "",
  );
  if (
    names.length > 0 &&
    names.every((name) => /^(pages\/|templates\/|tasks\.md$)/.test(name))
  ) {
    return isInside;
  }
  if (names.length !== 1 || !names[0] || names[0].includes("/")) {
    return () => false;
  }
  // A single page, which links to its files.
  if (getSize(others) > MAX_BYTES) {
    throw new TooMuchError();
  }
  const [bytes] = await read(others);
  const text = new TextDecoder().decode(bytes).replaceAll("\\", "");
  return (path) =>
    isInside(path) &&
    text.includes(FILES_FOLDER + encodeURIComponent(path.slice(folder.length)));
}

const STORED = new RegExp(`^(.*?/)?${FILES_FOLDER}`);

type Archived = Entry & {
  /** As the archive has it. */
  name: string;
};

async function openArchive(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Source<Archived>> {
  // Only loaded when it is needed.
  const { strToU8, unzip } = await import("fflate");
  const open = (filter: (file: UnzipFileInfo) => boolean) =>
    new Promise<Unzipped>((resolve, reject) =>
      unzip(bytes, { filter }, (error, unzipped) =>
        error ? reject(error) : resolve(unzipped),
      ),
    );
  const entries: Archived[] = [];
  await open(({ name, originalSize }) => {
    entries.push({ name, path: readName(name, strToU8), size: originalSize });
    return false;
  });
  return {
    entries,
    async read(wanted) {
      const names = new Set(wanted.map(({ name }) => name));
      const unzipped = await open(({ name }) => names.has(name));
      return wanted.map(
        ({ name }) => unzipped[name] as Uint8Array<ArrayBuffer>,
      );
    },
  };
}

/** macOS writes names as UTF-8 without saying so, and they are read as Latin-1 then. */
function readName(
  name: string,
  toBytes: (text: string, latin1: boolean) => Uint8Array,
): string {
  if (/[^\0-\xff]/.test(name)) {
    return name;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      toBytes(name, true),
    );
  } catch {
    return name;
  }
}
