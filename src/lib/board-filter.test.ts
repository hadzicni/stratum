import { describe, expect, it } from "vitest";

import {
  isFiltering,
  matchesFilter,
  parseFilter,
  toFilterQuery,
  toggle,
} from "./board-filter";

const TODAY = "2026-12-24";
const lists = [{ id: "home" }, { id: "work" }];
const parse = (query: string) => parseFilter(new URLSearchParams(query), lists);

describe("parseFilter", () => {
  it("reads what is known", () => {
    expect(parse("due=overdue,today,later&list=none,work,gone")).toEqual({
      due: ["today", "overdue"],
      lists: ["work", "none"],
    });
    expect(isFiltering(parse("due=later&list=gone"))).toBe(false);
  });

  it("reads what toFilterQuery wrote", () => {
    const filter = parse("due=today&list=home,none");
    expect(toFilterQuery(filter)).toBe("?due=today&list=home,none");
    expect(parse(toFilterQuery(filter))).toEqual(filter);
    expect(toFilterQuery(parse(""))).toBe("");
  });
});

describe("toggle", () => {
  it("adds and removes", () => {
    expect(toggle(["a"], "b")).toEqual(["a", "b"]);
    expect(toggle(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("matchesFilter", () => {
  const task = (
    dueDate: string | null,
    listId: string | null = null,
    completedAt: Date | null = null,
  ) => ({ dueDate, listId, completedAt });
  const matches = (query: string, ...args: Parameters<typeof task>) =>
    matchesFilter(task(...args), parse(query), TODAY);

  it("shows everything without a filter", () => {
    expect(matches("", null)).toBe(true);
    expect(matches("", TODAY, "home", new Date())).toBe(true);
  });

  it("filters by date", () => {
    expect(matches("due=today", TODAY)).toBe(true);
    expect(matches("due=today", "2026-12-23")).toBe(false);
    expect(matches("due=today", "2026-12-25")).toBe(false);
    expect(matches("due=today", null)).toBe(false);
    expect(matches("due=overdue", "2026-12-23")).toBe(true);
    expect(matches("due=overdue", TODAY)).toBe(false);
    expect(matches("due=today,overdue", TODAY)).toBe(true);
    expect(matches("due=today", TODAY, null, new Date())).toBe(false);
  });

  it("filters by list, and by both", () => {
    expect(matches("list=home", null, "home")).toBe(true);
    expect(matches("list=home", null, "work")).toBe(false);
    expect(matches("list=home", null)).toBe(false);
    expect(matches("list=none", null)).toBe(true);
    expect(matches("list=home,none", null, "home", new Date())).toBe(true);
    expect(matches("list=home&due=today", TODAY, "work")).toBe(false);
  });
});
