import { describe, expect, it } from "vitest";

import {
  isFiltering,
  matchesFilter,
  parseFilter,
  toFilterQuery,
  toggle,
} from "./board-filter";
import type { Priority } from "./priority";

const TODAY = "2026-12-24";
const lists = [{ id: "home" }, { id: "work" }];
const projects = [{ id: "move" }, { id: "trip" }];
const parse = (query: string) =>
  parseFilter(new URLSearchParams(query), { lists, projects });

describe("parseFilter", () => {
  it("reads what is known", () => {
    expect(
      parse(
        "due=overdue,today,later&list=none,work,gone&priority=low,high,top&project=gone,trip",
      ),
    ).toEqual({
      due: ["today", "overdue"],
      lists: ["work", "none"],
      projects: ["trip"],
      priorities: [3, 1],
    });
    expect(isFiltering(parse("due=later&list=gone&priority=4"))).toBe(false);
    expect(isFiltering(parse("priority=none"))).toBe(true);
  });

  it("reads what toFilterQuery wrote", () => {
    const filter = parse(
      "due=today&list=home,none&priority=none,medium&project=move,none",
    );
    expect(toFilterQuery(filter)).toBe(
      "?due=today&priority=medium,none&list=home,none&project=move,none",
    );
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
    priority: Priority = 0,
    projectId: string | null = null,
  ) => ({ dueDate, listId, projectId, completedAt, priority });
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

  it("filters by project, whatever the list is", () => {
    const inProject = [null, "home", null, 0, "move"] as const;
    expect(matches("project=move", ...inProject)).toBe(true);
    expect(matches("project=trip", ...inProject)).toBe(false);
    expect(matches("project=move&list=work", ...inProject)).toBe(false);
    expect(matches("project=none", ...inProject)).toBe(false);
    expect(matches("project=none", null)).toBe(true);
  });

  it("filters by priority, also what is done", () => {
    expect(matches("priority=high", null, null, null, 3)).toBe(true);
    expect(matches("priority=high", null, null, new Date(), 3)).toBe(true);
    expect(matches("priority=high,low", null, null, null, 2)).toBe(false);
    expect(matches("priority=none", null)).toBe(true);
    expect(matches("priority=high&due=today", null, null, null, 3)).toBe(false);
  });
});
