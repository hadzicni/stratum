import type { StoredFile } from "@/lib/files/files";
import { UNTITLED } from "@/lib/pages/page-tree";

const MAX_LENGTH = 80;

/** Turns a title into a name that every file system takes. */
export function toFileName(title: string): string {
  const name = [
    ...title
      .normalize("NFC")
      .replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ")
      .replace(/\s+/g, " "),
  ]
    .slice(0, MAX_LENGTH)
    .join("")
    // Windows does not take a dot or space at the end, and one at the start hides. With
    // ".md", a file could have the name of the folder of another page.
    .replace(/^[. ]+|(\.md|[. ])+$/gi, "");
  return name || UNTITLED;
}

/** Gives each name once per folder, also where upper case makes no difference. */
export function createNames() {
  const taken = new Set<string>();
  return (folder: string, name: string, extension = ""): string => {
    for (let number = 1; ; number += 1) {
      const path = `${folder}${number > 1 ? `${name} ${number}` : name}${extension}`;
      if (!taken.has(path.toLowerCase())) {
        taken.add(path.toLowerCase());
        return path;
      }
    }
  };
}

/** The folder of an export with the notes of days, among those of its pages. */
export const DAYS = "Days";

/** The folder of an export with the images and files of its pages. */
export const FILES_FOLDER = "files/";

/** Finds a place for each file, once a text asks for it. */
export function createFilePaths(files: Pick<StoredFile, "id" | "name">[]) {
  const names = new Map(files.map(({ id, name }) => [id, name]));
  const getName = createNames();
  /** The files that are used, by their ID. */
  const paths = new Map<string, string>();
  function getPath(id: string): string | undefined {
    const name = names.get(id);
    if (name !== undefined && !paths.has(id)) {
      const [extension = ""] = /\.[\p{L}\d_-]{1,16}$/u.exec(name) ?? [];
      const base = name.slice(0, name.length - extension.length);
      paths.set(id, getName(FILES_FOLDER, toFileName(base), extension));
    }
    return paths.get(id);
  }
  return { paths, getPath };
}

/** Writes the path of a file in one way, whatever wrote it. */
export const normalizePath = (path: string): string =>
  path
    .normalize("NFC")
    .replaceAll("\0", "")
    .split("/")
    .filter((part) => part && part !== ".")
    .join("/");

/** The address of a file as a link in another one has it. */
export function getRelativeLink(from: string, to: string): string {
  const start = from.split("/").slice(0, -1);
  const target = to.split("/");
  let shared = 0;
  while (shared < start.length && start[shared] === target[shared]) {
    shared += 1;
  }
  return [
    ...start.slice(shared).map(() => ".."),
    ...target.slice(shared).map(encodeURIComponent),
  ].join("/");
}

/** The file that a link in another one leads to. Null if it is no such link. */
export function resolveLink(from: string, link: string): string | null {
  if (/^([a-z][a-z\d+.-]*:|\/|#)/i.test(link)) {
    return null;
  }
  const path = from.split("/").slice(0, -1);
  try {
    for (const part of decodeURIComponent(link.split(/[?#]/)[0]).split("/")) {
      if (part === "..") {
        path.pop();
      } else if (part && part !== ".") {
        path.push(part);
      }
    }
  } catch {
    return null;
  }
  return path.join("/");
}

/** Tells the browser to save a response under a name. */
export const toAttachment = (name: string) =>
  `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\%]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)}`;
