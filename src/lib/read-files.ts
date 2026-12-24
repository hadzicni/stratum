import {
  MAX_IMPORT_FILES,
  MAX_IMPORT_LENGTH,
  PAGE_FILE,
  type ImportFile,
} from "@/lib/markdown/import-limits";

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

const isPage = (path: string) =>
  PAGE_FILE.test(path) && !/(^|\/)(\.|__MACOSX\/)/.test(path);

// No character takes more bytes than this.
const MAX_BYTES = MAX_IMPORT_LENGTH * 4;
const TOO_MUCH = "This is too much at once. Import a part of it first.";

/** Reads the texts among files, also those in archives. */
export async function readFiles(
  files: File[],
): Promise<ImportFile[] | { error: string }> {
  const texts: ImportFile[] = [];
  let length = 0;
  const add = (path: string, text: string) => {
    length += text.length;
    texts.push({ path, text });
  };
  for (const file of files) {
    const path = paths.get(file) ?? file.name;
    const isArchive = /\.zip$/i.test(path);
    if (!isArchive && !isPage(path)) {
      continue;
    }
    try {
      if (isArchive) {
        const { texts, size } = await openArchive(file);
        length += size > MAX_BYTES ? size : 0;
        for (const [name, text] of texts) {
          add(name, text);
        }
      } else if (file.size > MAX_BYTES) {
        return { error: TOO_MUCH };
      } else {
        add(path, await file.text());
      }
    } catch {
      return { error: `"${file.name}" could not be read.` };
    }
    if (length > MAX_IMPORT_LENGTH || texts.length > MAX_IMPORT_FILES) {
      return { error: TOO_MUCH };
    }
  }
  return texts.length > 0
    ? texts
    : { error: "There is no Markdown in these files." };
}

/** Only unpacks texts, and none after they get too large for the memory. */
async function openArchive(file: File) {
  // Only loaded when it is needed.
  const { strFromU8, unzip } = await import("fflate");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let size = 0;
  const unzipped = await new Promise<Record<string, Uint8Array>>(
    (resolve, reject) =>
      unzip(
        bytes,
        {
          filter({ name, originalSize }) {
            size += isPage(name) ? originalSize : 0;
            return isPage(name) && size <= MAX_BYTES;
          },
        },
        (error, unzipped) => (error ? reject(error) : resolve(unzipped)),
      ),
  );
  const texts = Object.entries(unzipped).map(
    ([name, bytes]) => [name, strFromU8(bytes)] as const,
  );
  return { texts, size };
}
