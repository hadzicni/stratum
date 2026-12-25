import { describe, expect, it } from "vitest";

import {
  getCopyTitle,
  buildPageTree,
  getAncestors,
  getStepTarget,
  getSubtreeIds,
  listInTreeOrder,
  movePageInList,
} from "./page-tree";

const page = (id: string, parentId: string | null = null) => ({
  id,
  parentId,
  title: id,
  icon: null,
});
const pages = [
  page("a1", "a"),
  page("a"),
  page("b"),
  page("a2", "a"),
  page("a1x", "a1"),
];

describe("buildPageTree", () => {
  it("nests pages in their given order", () => {
    expect(buildPageTree(pages)).toMatchObject([
      {
        id: "a",
        children: [
          { id: "a1", children: [{ id: "a1x", children: [] }] },
          { id: "a2", children: [] },
        ],
      },
      { id: "b", children: [] },
    ]);
  });

  it("leaves out the notes of days and projects, with what is inside", () => {
    expect(
      buildPageTree([
        { ...page("d"), day: "2026-12-24" },
        { ...page("p"), projectId: "x" },
        page("p1", "p"),
        page("a"),
      ]),
    ).toMatchObject([{ id: "a" }]);
  });

  it("shows a page without its parent at the top level", () => {
    expect(buildPageTree([page("x", "missing")])).toMatchObject([{ id: "x" }]);
  });
});

describe("listInTreeOrder", () => {
  it("lists each page before the pages inside it", () => {
    expect(listInTreeOrder(pages).map(({ id }) => id)).toEqual([
      "a",
      "a1",
      "a1x",
      "a2",
      "b",
    ]);
  });
});

describe("getAncestors", () => {
  it("lists the outermost page first", () => {
    expect(getAncestors(pages, "a1x").map(({ id }) => id)).toEqual(["a", "a1"]);
    expect(getAncestors(pages, "a")).toEqual([]);
    expect(getAncestors(pages, "missing")).toEqual([]);
  });

  it("ends if pages are inside each other", () => {
    expect(getAncestors([page("x", "y"), page("y", "x")], "x")).toHaveLength(2);
  });
});

describe("getSubtreeIds", () => {
  it("contains the page and everything inside it", () => {
    expect([...getSubtreeIds(pages, "a")].sort()).toEqual([
      "a",
      "a1",
      "a1x",
      "a2",
    ]);
  });
});

describe("movePageInList", () => {
  const ids = (list: { id: string; parentId: string | null }[]) =>
    list.map(({ id, parentId }) => `${parentId ?? ""}/${id}`);

  it("moves a page before another one or to the end", () => {
    expect(
      ids(movePageInList(pages, "b", { parentId: "a", beforeId: "a2" })),
    ).toEqual(["a/a1", "/a", "a/b", "a/a2", "a1/a1x"]);
    expect(
      ids(movePageInList(pages, "a1", { parentId: null, beforeId: null })),
    ).toEqual(["/a", "/b", "a/a2", "a1/a1x", "/a1"]);
  });
});

describe("getStepTarget", () => {
  const siblings = [page("a"), page("b"), page("b1", "b"), page("c")];

  it("moves by one place among the pages with the same parent", () => {
    expect(getStepTarget(siblings, "b", "up")?.beforeId).toBe("a");
    expect(getStepTarget(siblings, "a", "down")?.beforeId).toBe("c");
    expect(getStepTarget(siblings, "b", "down")?.beforeId).toBeNull();
  });

  it("returns null at both ends", () => {
    expect(getStepTarget(siblings, "a", "up")).toBeNull();
    expect(getStepTarget(siblings, "c", "down")).toBeNull();
    expect(getStepTarget(siblings, "b1", "up")).toBeNull();
    expect(getStepTarget(siblings, "missing", "down")).toBeNull();
  });
});

describe("getCopyTitle", () => {
  it("names a copy, and counts copies of a copy", () => {
    expect(getCopyTitle("Trip")).toBe("Trip (copy)");
    expect(getCopyTitle("Trip (copy)")).toBe("Trip (copy 2)");
    expect(getCopyTitle("Trip (copy 9)")).toBe("Trip (copy 10)");
    expect(getCopyTitle("")).toBe("");
  });

  it("never gets too long", () => {
    const title = getCopyTitle("🏔️".repeat(100));
    expect([...title]).toHaveLength(200);
    expect(title.endsWith(" (copy)")).toBe(true);
  });
});
