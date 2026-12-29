import type { JSONContent } from "@tiptap/core";

import { parseDueDate } from "@/lib/dates/due-date";
import { toAlt } from "@/lib/editor/blocks/file-attributes";
import { MAX_CONTENT_LENGTH, parsePageContent } from "@/lib/editor/content";
import { MAX_FILE_BYTES, toStoredName } from "@/lib/files/files";
import { pageFromMarkdown } from "@/lib/markdown/from-markdown";
import { planData, type PlannedData } from "@/lib/markdown/import-data";
import {
  PAGE_FILE,
  type Attachment,
  type ImportFile,
} from "@/lib/markdown/import-limits";
import type { Lost } from "@/lib/markdown/lost";
import { DAYS, normalizePath, resolveLink } from "@/lib/markdown/paths";

/** A page as it is sent. The order among those with the same parent is theirs. */
export type PlannedPage = {
  id: string;
  parentId: string | null;
  isFolder: boolean;
  title: string;
  icon: string | null;
  /** The ID of a planned file, and of the image itself once it is sent. */
  coverId: string | null;
  isWide: boolean;
  isLocked: boolean;
  content: JSONContent | null;
  /** The date that the page is the note of. Most have none. */
  day?: string;
};

/** An image or file that a page or task has. Until it is sent, one with this ID is there. */
export type PlannedFile = {
  id: string;
  attachment: Attachment;
  name: string;
  alt: string;
  caption?: string;
  width?: number;
  /** Otherwise it stays a file, even if it is an image. */
  isImage: boolean;
};

export type PlannedImport = PlannedData & {
  /** Each page comes after the one it is in. */
  pages: PlannedPage[];
  files: PlannedFile[];
};

type Entry = {
  id: string;
  parent: Entry | null;
  name: string;
  path: string;
  /** Missing for a folder that has no page. */
  file?: PlacedFile;
};

/** The source is the path from which its links start. */
type PlacedFile = ImportFile & { source: string };

const { compare } = new Intl.Collator("en", { numeric: true });

/** How long the browser may be busy before it can draw again. */
const BUSY_FOR_MS = 30;

/**
 * Makes a page of each file, inside the page or folder that its path has it in. A folder
 * with a page of the same name next to it is that page. This is done in the browser, because some Markdown takes very long to read.
 */
export async function planImport(texts: ImportFile[]): Promise<PlannedImport> {
  const { files: placed, exports } = withoutSharedFolder(texts);
  const entries = createEntries(placed);
  const inside = Map.groupBy(entries, ({ parent }) => parent);
  const idsByPath = new Map(entries.map(({ path, id }) => [path, id]));
  const pages: PlannedPage[] = [];
  const files: PlannedFile[] = [];
  const lost: Lost[] = [];
  let since = performance.now();

  async function addInside(parent: Entry | null) {
    const entries = inside.get(parent)?.sort((a, b) => compare(a.name, b.name));
    for (const entry of entries ?? []) {
      if (performance.now() - since > BUSY_FOR_MS) {
        await new Promise((resolve) => setTimeout(resolve));
        since = performance.now();
      }
      const { page, files: used, lost: missing } = readPage(entry, idsByPath);
      files.push(...used);
      lost.push(...missing);
      // What is inside a page that failed still needs its place.
      if (page || inside.has(entry)) {
        const count = pages.push({
          ...(page ?? pageFromMarkdown("", entry.name)),
          id: entry.id,
          parentId: parent?.id ?? null,
          isFolder: !entry.file,
        });
        await addInside(entry);
        if (!entry.file && pages.length === count) {
          // Nothing in the folder could be read.
          pages.pop();
        }
      }
    }
  }

  await addInside(null);
  const data: PlannedData = {
    projects: [],
    lists: [],
    statuses: [],
    tasks: [],
    files: [],
    lost: [],
  };
  for (const { root, attachments } of exports) {
    const ids = new Map(
      entries.flatMap(({ id, file }) =>
        file?.attachments === attachments ? [[file.source, id]] : [],
      ),
    );
    const pagesById = new Map(pages.map((page) => [page.id, page]));
    for (const [path, id] of ids) {
      const page = pagesById.get(id);
      const day = getNotedDay(path.slice(root.length));
      // Another archive may have one of the same day, which stays a page.
      if (page && day && pages.every((other) => other.day !== day)) {
        Object.assign(page, { day, parentId: null });
      }
    }
    const found = await planData(pages, {
      read: (name) => attachments.get(root + name),
      getPage: (path) =>
        pagesById.get(ids.get(normalizePath(root + path)) ?? ""),
    });
    for (const name of keys(data)) {
      (data[name] as unknown[]).push(...found[name]);
    }
  }
  const allFiles = [...files, ...data.files];
  // The folders with the notes of days and projects are empty now.
  const parents = new Set(pages.map(({ parentId }) => parentId));
  return {
    ...data,
    pages: pages.filter(({ id, isFolder }) => !isFolder || parents.has(id)),
    files: allFiles,
    lost: [
      ...lost,
      ...data.lost,
      ...listLeftOut(texts, placed, exports),
      ...listUnused(texts, exports, allFiles),
    ],
  };
}

/** What is in an export, but not read. */
function listLeftOut(
  texts: ImportFile[],
  placed: PlacedFile[],
  exports: Export[],
): Lost[] {
  const sources = new Set(placed.map(({ source }) => source));
  const paths = texts.map(({ path }) => normalizePath(path));
  return exports.flatMap(({ root, attachments }) => [
    ...paths
      .filter(
        (path) => path.startsWith(`${root}templates/`) && !sources.has(path),
      )
      .map((path): Lost => ({
        what: "template",
        name: path.slice(path.lastIndexOf("/") + 1).replace(PAGE_FILE, ""),
      })),
    ...(PROFILE.some((name) => attachments.has(root + name))
      ? [{ what: "profile" } as const]
      : []),
  ]);
}

const PROFILE = ["profile.json", "picture.jpg"];

/** The files next to pages that none of them shows or links to. */
function listUnused(
  texts: ImportFile[],
  exports: Export[],
  files: PlannedFile[],
): Lost[] {
  const used = new Set(files.map(({ attachment }) => attachment));
  const all = new Set(texts.flatMap(({ attachments }) => attachments ?? []));
  return [...all].flatMap((attachments) => {
    const roots = exports.flatMap((found) =>
      found.attachments === attachments ? found.root : [],
    );
    const isData = (path: string) =>
      roots.some(
        (root) =>
          path.startsWith(root) &&
          /^([a-z]+\.json|picture\.jpg)$/.test(path.slice(root.length)),
      );
    return [...attachments].flatMap(([path, attachment]) =>
      used.has(attachment) ||
      PAGE_FILE.test(path) ||
      /\.zip$/i.test(path) ||
      isData(path)
        ? []
        : { what: "unused" as const, name: path },
    );
  });
}

/** The date that a file of an export is the note of, or null. */
function getNotedDay(path: string): string | null {
  const folder = `pages/${DAYS}/`;
  return path.startsWith(folder)
    ? parseDueDate(path.slice(folder.length).replace(PAGE_FILE, ""))
    : null;
}

const keys = <T extends object>(value: T) => Object.keys(value) as (keyof T)[];

// Some apps put an ID after the name of each page, but not of the folder next to it.
const withoutIds = (path: string) => path.replace(/ [\da-f]{32}(?=\/|$)/g, "");

/** Finds the pages, and the folders that have none. */
function createEntries(files: PlacedFile[]): Entry[] {
  const entries = new Map<string, Entry>();
  const byName = new Map<string, Entry>();

  function add(path: string, file?: PlacedFile): Entry {
    const entry: Entry = {
      id: crypto.randomUUID(),
      parent: null,
      name: withoutIds(path.slice(path.lastIndexOf("/") + 1)),
      path: file?.path ?? path,
      file,
    };
    // "a.md" and "a.txt" are two pages, and so are two files from different archives.
    entries.set(entries.has(path) ? entry.id : path, entry);
    if (!byName.has(withoutIds(path))) {
      byName.set(withoutIds(path), entry);
    }
    return entry;
  }

  function getParent(path: string): Entry | null {
    const folder = path.slice(0, Math.max(path.lastIndexOf("/"), 0));
    if (!folder) {
      return null;
    }
    const known = entries.get(folder) ?? byName.get(withoutIds(folder));
    if (known) {
      return known;
    }
    const entry = add(folder);
    entry.parent = getParent(folder);
    return entry;
  }

  // All of them first, so that folders find their page.
  for (const file of files) {
    add(file.path.replace(PAGE_FILE, ""), file);
  }
  for (const entry of [...entries.values()]) {
    entry.parent = getParent(entry.path);
  }
  return [...entries.values()];
}

/** An archive or folder that was exported, which is where its paths start. */
type Export = {
  root: string;
  attachments: ReadonlyMap<string, Attachment>;
};

// The shortest path before it, since a page can be called "pages" too.
const IN_EXPORT = /^((?:.*?\/)??)(?:pages\/|templates\/|tasks\.md$)/;

function findExports(files: PlacedFile[]): Export[] {
  const exports: Export[] = [];
  for (const { source, attachments } of files) {
    const root = IN_EXPORT.exec(source)?.[1];
    if (
      root !== undefined &&
      attachments &&
      !exports.some(
        (known) => known.root === root && known.attachments === attachments,
      )
    ) {
      exports.push({ root, attachments });
    }
  }
  return exports;
}

/** Leaves out folders that everything is in, and what an export has besides pages. */
function withoutSharedFolder(files: ImportFile[]): {
  files: PlacedFile[];
  exports: Export[];
} {
  let current = files.map((file): PlacedFile => {
    const path = normalizePath(file.path);
    return { ...file, path, source: path };
  });
  let exports: Export[] = [];
  if (current.every(({ path }) => IN_EXPORT.test(path))) {
    exports = findExports(current);
    // Their data says more than that text.
    const texts = current.filter(
      ({ path, attachments }) =>
        IN_EXPORT.exec(path)?.[0] !== path ||
        !attachments?.has(path.replace(/md$/, "json")),
    );
    const pages = texts.filter(({ path }) => /(^|\/)pages\//.test(path));
    current = pages.length > 0 ? pages : texts;
    // What is in "pages" keeps its folders, even if it is only one.
    const [root] = /^(.*?\/)?pages\//.exec(current[0]?.path) ?? [];
    if (root && current.every(({ path }) => path.startsWith(root))) {
      return {
        files: current.map((file) => ({
          ...file,
          path: file.path.slice(root.length),
        })),
        exports,
      };
    }
  }
  for (;;) {
    const [first] = current;
    const end = first?.path.indexOf("/") ?? -1;
    const folder = first?.path.slice(0, end + 1);
    if (!folder || !current.every(({ path }) => path.startsWith(folder))) {
      return { files: current, exports };
    }
    current = current.map((file) => ({
      ...file,
      path: file.path.slice(folder.length),
    }));
  }
}

type ReadPage = ReturnType<typeof pageFromMarkdown>;

function readPage(
  { name, file }: Entry,
  idsByPath: ReadonlyMap<string, string>,
): { page: ReadPage | null; files: PlannedFile[]; lost: Lost[] } {
  const files: PlannedFile[] = [];
  const failed = {
    page: null,
    files: [],
    lost: [{ what: "page", name } as const],
  };
  /** Each of them once, since some of the text is read twice. */
  const found = new Map<string, Lost>();
  if (file && file.text.length > MAX_CONTENT_LENGTH) {
    return failed;
  }
  const resolve = (from: string, url: string) =>
    resolveLink(from, url)?.normalize("NFC");
  try {
    const page = pageFromMarkdown(file?.text ?? "", name, {
      onLost: (what, detail) =>
        found.set(`${what} ${detail}`, { what, name: detail }),
      getPageId(url) {
        const target = file && resolve(file.path, url);
        return target
          ? (idsByPath.get(target) ?? idsByPath.get(`${target}.md`))
          : undefined;
      },
      getFile(url, { text, caption, isImage, width }) {
        const target = file && resolve(file.source, url);
        const attachment = target && file.attachments?.get(target);
        if (!attachment) {
          return undefined;
        }
        const id = crypto.randomUUID();
        const name = toStoredName(
          !isImage && hasSameExtension(text, attachment.name)
            ? text
            : attachment.name,
        );
        const alt = isImage ? toAlt(text) : "";
        files.push({
          id,
          attachment,
          name,
          alt,
          ...(caption && { caption: toAlt(caption) }),
          width,
          isImage,
        });
        // Whether it can be stored at all is only known later.
        const size = Math.min(Math.max(attachment.size, 1), MAX_FILE_BYTES);
        return { type: "file", attrs: { id, name, size } };
      },
    });
    const lost = [...found.values()].map(({ what, name }) => ({
      what,
      name: name ? `${readable(name)}, in "${page.title}"` : page.title,
    }));
    if (!page.content) {
      return { page, files, lost };
    }
    const result = parsePageContent(JSON.stringify(page.content));
    return "error" in result
      ? failed
      : { page: { ...page, content: result.content }, files, lost };
  } catch {
    // Something nested deeper than can be read.
    return failed;
  }
}

/** An address without its signs for spaces and others. */
function readable(url: string): string {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}

/** A link of an export says the name that the file had. */
const hasSameExtension = (text: string, name: string) => {
  const extension = /\.[^.]+$/.exec(name)?.[0];
  return extension !== undefined && text.endsWith(extension);
};
