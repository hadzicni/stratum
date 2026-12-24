import type { JSONContent } from "@tiptap/core";

import { MAX_CONTENT_LENGTH, parsePageContent } from "@/lib/editor/content";
import { pageFromMarkdown } from "@/lib/markdown/from-markdown";
import { PAGE_FILE, type ImportFile } from "@/lib/markdown/import-limits";
import { resolveLink } from "@/lib/markdown/paths";

/** A page as it is sent. The order among those with the same parent is theirs. */
export type PlannedPage = {
  id: string;
  parentId: string | null;
  isFolder: boolean;
  title: string;
  icon: string | null;
  content: JSONContent | null;
};

export type PlannedImport = {
  /** Each page comes after the one it is in. */
  pages: PlannedPage[];
  /** The names of files that could not be read. */
  failed: string[];
};

type Entry = {
  id: string;
  parent: Entry | null;
  name: string;
  path: string;
  /** Missing for a folder that has no page. */
  file?: ImportFile;
};

const { compare } = new Intl.Collator("en", { numeric: true });

/** How long the browser may be busy before it can draw again. */
const BUSY_FOR_MS = 30;

/**
 * Makes a page of each file, inside the page or folder that its path has it in. A folder
 * with a page of the same name next to it is that page. This is done in the browser, because some Markdown takes very long to read.
 */
export async function planImport(files: ImportFile[]): Promise<PlannedImport> {
  const entries = createEntries(withoutSharedFolder(files));
  const inside = Map.groupBy(entries, ({ parent }) => parent);
  const idsByPath = new Map(entries.map(({ path, id }) => [path, id]));
  const pages: PlannedPage[] = [];
  const failed: string[] = [];
  let since = performance.now();

  async function addInside(parent: Entry | null) {
    const entries = inside.get(parent)?.sort((a, b) => compare(a.name, b.name));
    for (const entry of entries ?? []) {
      if (performance.now() - since > BUSY_FOR_MS) {
        await new Promise((resolve) => setTimeout(resolve));
        since = performance.now();
      }
      const page = readPage(entry, idsByPath);
      if (!page) {
        failed.push(entry.name);
      }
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

/** Leaves out folders that everything is in, and what an export has besides pages. */
function withoutSharedFolder(files: ImportFile[]): ImportFile[] {
  let current = files.map(({ path, text }) => ({
    path: path
      .normalize("NFC")
      .replaceAll("\0", "")
      .split("/")
      .filter((part) => part && part !== ".")
      .join("/"),
    text,
  }));
  if (
    current.every(({ path }) =>
      /(^|\/)(pages\/|templates\/|tasks\.md$)/.test(path),
    )
  ) {
    const pages = current.filter(({ path }) => /(^|\/)pages\//.test(path));
    current = pages.length > 0 ? pages : current;
    // What is in "pages" keeps its folders, even if it is only one.
    const [root] = /^(.*?\/)?pages\//.exec(current[0]?.path) ?? [];
    if (root && current.every(({ path }) => path.startsWith(root))) {
      return current.map(({ path, text }) => ({
        path: path.slice(root.length),
        text,
      }));
    }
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
): Pick<PlannedPage, "title" | "icon" | "content"> | null {
  if (file && file.text.length > MAX_CONTENT_LENGTH) {
    return null;
  }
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
      return page;
    }
    const result = parsePageContent(JSON.stringify(page.content));
    return "error" in result ? null : { ...page, content: result.content };
  } catch {
    // Something nested deeper than can be read.
    return null;
  }
}
