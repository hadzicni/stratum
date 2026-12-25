import { MAX_PAGE_TITLE_LENGTH } from "@/lib/pages/page-input";
export type PageNode = {
  id: string;
  parentId: string | null;
  isFolder?: boolean;
  title: string;
  icon: string | null;
  /** The date that the page is the note of. */
  day?: string | null;
  /** The project whose notes are in it. */
  projectId?: string | null;
};

export type PageTree<T extends PageNode> = T & { children: PageTree<T>[] };

export const UNTITLED = "Untitled";

export const getPageTitle = ({ title }: { title: string }) => title || UNTITLED;

/** Names a copy after its page, and a copy of a copy with a number. */
export function getCopyTitle(title: string): string {
  if (!title) {
    return "";
  }
  const [, name, number] = /^(.*) \(copy(?: (\d{1,3}))?\)$/.exec(title) ?? [];
  const suffix = name ? ` (copy ${Number(number ?? 1) + 1})` : " (copy)";
  return (
    [...(name ?? title)]
      .slice(0, MAX_PAGE_TITLE_LENGTH - suffix.length)
      .join("") + suffix
  );
}

/**
 * Nests pages below their parents and keeps their order. The notes of days and projects,
 * with what is inside them, are left out: the week and the project lead to them.
 */
export function buildPageTree<T extends PageNode>(pages: T[]): PageTree<T>[] {
  const nodes = new Map(
    pages.map((page) => [page.id, { ...page, children: [] } as PageTree<T>]),
  );
  const roots: PageTree<T>[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    (parent?.children ?? roots).push(node);
  }
  return roots.filter((page) => !isElsewhere(page));
}

/** A page that is not in the tree itself, but may have pages inside it. */
const isElsewhere = ({ day, projectId }: PageNode) => !!day || !!projectId;

/** Lists the pages as the open tree shows them, each before its children. */
export function listInTreeOrder<T extends PageNode>(pages: T[]): T[] {
  const list = (nodes: PageTree<T>[]): T[] =>
    nodes.flatMap((node) => [node, ...list(node.children)]);
  return list(buildPageTree(pages));
}

const indexes = new WeakMap<PageNode[], Map<string, PageNode>>();

/** Kept for each list, since the path of many pages is often asked for at once. */
function getIndex<T extends PageNode>(pages: T[]): Map<string, T> {
  let byId = indexes.get(pages);
  if (!byId) {
    byId = new Map(pages.map((page) => [page.id, page]));
    indexes.set(pages, byId);
  }
  return byId as Map<string, T>;
}

/** Returns the pages that contain a page, outermost first. */
export function getAncestors<T extends PageNode>(pages: T[], id: string): T[] {
  const byId = getIndex(pages);
  const ancestors: T[] = [];
  let parentId = byId.get(id)?.parentId;
  while (parentId) {
    const parent = byId.get(parentId);
    if (!parent || ancestors.includes(parent)) {
      break;
    }
    ancestors.unshift(parent);
    parentId = parent.parentId;
  }
  return ancestors;
}

/** Returns the page and all pages inside it. */
export function getSubtreeIds(pages: PageNode[], id: string): Set<string> {
  const childIds = Map.groupBy(pages, (page) => page.parentId);
  const ids = new Set([id]);
  // A set also visits the values that are added while iterating.
  for (const current of ids) {
    for (const child of childIds.get(current) ?? []) {
      ids.add(child.id);
    }
  }
  return ids;
}

export type MoveTarget = { parentId: string | null; beforeId: string | null };

/** Applies a move to a list of pages in the order of the tree. */
export function movePageInList<T extends PageNode>(
  pages: T[],
  id: string,
  { parentId, beforeId }: MoveTarget,
): T[] {
  const page = pages.find((page) => page.id === id);
  if (!page) {
    return pages;
  }
  const others = pages.filter((other) => other !== page);
  const index = beforeId
    ? others.findIndex((other) => other.id === beforeId)
    : -1;
  others.splice(index === -1 ? others.length : index, 0, { ...page, parentId });
  return others;
}

/** Returns where a page goes when it moves by one place, if it can. */
export function getStepTarget(
  pages: PageNode[],
  id: string,
  step: "up" | "down",
): MoveTarget | null {
  const parentId = pages.find((page) => page.id === id)?.parentId ?? null;
  const siblings = pages.filter(
    (page) => page.parentId === parentId && !isElsewhere(page),
  );
  const index = siblings.findIndex((page) => page.id === id);
  if (step === "up") {
    return index > 0 ? { parentId, beforeId: siblings[index - 1].id } : null;
  }
  return index !== -1 && index < siblings.length - 1
    ? { parentId, beforeId: siblings[index + 2]?.id ?? null }
    : null;
}
