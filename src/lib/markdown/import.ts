import type { JSONContent } from "@tiptap/core";

import { parsePageContent } from "@/lib/editor/content";
import { pageFromMarkdown } from "@/lib/markdown/from-markdown";
import {
  MAX_IMPORT_FILES,
  MAX_IMPORT_LENGTH,
  PAGE_FILE,
  type ImportFile,
} from "@/lib/markdown/import-limits";
import { resolveLink } from "@/lib/markdown/paths";

export type NewPage = {
  id: string;
  parentId: string | null;
  /** The place among the pages with the same parent. */
  position: number;
  title: string;
  icon: string | null;
  content: JSONContent | null;
  text: string;
};

export type PlannedImport = {
  /** Each page comes after the one it is in. */
  pages: NewPage[];
  /** The names of files that could not be read. */
  failed: string[];
};

type Entry = {
  id: string;
  parent: Entry | null;
  name: string;
  /** Missing for a folder that has no page. */
  file?: ImportFile;
};

const { compare } = new Intl.Collator("en", { numeric: true });

/** Makes a page of each file, inside the page or folder that its path has it in. */
export function planImport(files: ImportFile[]): PlannedImport {
  const entries = createEntries(withoutSharedFolder(files));
  const inside = Map.groupBy(entries, ({ parent }) => parent);
  const idsByPath = new Map(
    entries.flatMap(({ file, id }) => (file ? [[file.path, id]] : [])),
  );
  const pages: NewPage[] = [];
  const failed: string[] = [];
  const addInside = (parent: Entry | null) =>
    inside
      .get(parent)
      ?.sort((a, b) => compare(a.name, b.name))
      .forEach((entry, position) => {
        const page = readPage(entry, idsByPath);
        if (!page) {
          failed.push(entry.name);
        }
        // What is inside a page that failed still needs its place.
        if (page || inside.has(entry)) {
          pages.push({
            ...(page ?? {
              title: entry.name,
              icon: null,
              content: null,
              text: "",
            }),
            id: entry.id,
            parentId: parent?.id ?? null,
            position,
          });
          addInside(entry);
        }
      });
  addInside(null);
  return { pages, failed };
}

// Some apps put an ID after the name of each page, but not of the folder next to it.
const withoutIds = (path: string) => path.replace(/ [\da-f]{32}(?=\/|$)/g, "");

/** Finds the pages, and the folders that have none. */
function createEntries(files: ImportFile[]): Entry[] {
  const entries = new Map<string, Entry>();
  const byName = new Map<string, Entry>();

  function add(path: string, file?: ImportFile): Entry {
    const entry: Entry = {
      id: crypto.randomUUID(),
      parent: null,
      name: withoutIds(path.slice(path.lastIndexOf("/") + 1)),
      file,
    };
    // "a.md" and "a.txt" are two pages.
    entries.set(entries.has(path) ? file!.path : path, entry);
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
    entry.parent = getParent(entry.file!.path);
  }
  return [...entries.values()];
}

/** Leaves out folders that everything is in, and what an export has besides pages. */
function withoutSharedFolder(files: ImportFile[]): ImportFile[] {
  let current = files.map(({ path, text }) => ({
    path: path.normalize("NFC"),
    text,
  }));
  if (
    current.every(({ path }) =>
      /(^|\/)(pages\/|templates\/|tasks\.md$)/.test(path),
    )
  ) {
    const pages = current.filter(({ path }) => /(^|\/)pages\//.test(path));
    current = pages.length > 0 ? pages : current;
  }
  for (;;) {
    const [first] = current;
    const end = first?.path.indexOf("/") ?? -1;
    const folder = first?.path.slice(0, end + 1);
    if (!folder || !current.every(({ path }) => path.startsWith(folder))) {
      return current;
    }
    current = current.map(({ path, text }) => ({
      path: path.slice(folder.length),
      text,
    }));
  }
}

function readPage(
  { name, file }: Entry,
  idsByPath: ReadonlyMap<string, string>,
): Pick<NewPage, "title" | "icon" | "content" | "text"> | null {
  try {
    const page = pageFromMarkdown(file?.text ?? "", name, {
      getPageId(url) {
        const target = file && resolveLink(file.path, url)?.normalize("NFC");
        return target
          ? (idsByPath.get(target) ?? idsByPath.get(`${target}.md`))
          : undefined;
      },
    });
    if (!page.content) {
      return { ...page, text: "" };
    }
    const result = parsePageContent(JSON.stringify(page.content));
    return "error" in result ? null : { ...page, ...result };
  } catch {
    // Something nested deeper than can be read.
    return null;
  }
}

/** Checks files as sent by a browser. */
export function parseImportFiles(value: unknown): ImportFile[] | null {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_IMPORT_FILES
  ) {
    return null;
  }
  const files: ImportFile[] = [];
  let length = 0;
  for (const file of value) {
    const { path, text } = (file ?? {}) as Partial<ImportFile>;
    if (
      typeof path !== "string" ||
      typeof text !== "string" ||
      path.length > 1000 ||
      !PAGE_FILE.test(path)
    ) {
      return null;
    }
    length += text.length;
    const parts = path.split("/").filter((part) => part && part !== ".");
    if (parts.length === 0 || parts.length > 20 || length > MAX_IMPORT_LENGTH) {
      return null;
    }
    files.push({ path: parts.join("/"), text });
  }
  return files;
}
