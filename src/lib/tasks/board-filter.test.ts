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
        "due=overdue,today,later&is=waiting,gone&list=none,work,gone&priority=low,high,top&project=gone,trip",
      ),
    ).toEqual({
      due: ["today", "overdue"],
      is: ["waiting"],
      lists: ["work", "none"],
      projects: ["trip"],
      priorities: [3, 1],
    });
    expect(isFiltering(parse("due=later&list=gone&priority=4"))).toBe(false);
    expect(isFiltering(parse("priority=none"))).toBe(true);
  });

  it("reads what toFilterQuery wrote", () => {
    const filter = parse(
      "due=none,today&is=waiting&list=home,none&priority=none,medium&project=move,none",
    );
    expect(toFilterQuery(filter)).toBe(
      "?due=today,none&is=waiting&priority=medium,none&list=home,none&project=move,none",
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
    /** Whether each task that comes first is done. */
    before: boolean[] = [],
  ) => ({
    dueDate,
    listId,
    projectId,
    completedAt,
    priority,
    waitsFor: before.map((done) => ({ id: "other", title: "Other", done })),
  });
  const matches = (query: string, ...args: Parameters<typeof task>) =>
    matchesFilter(task(...args), parse(query), TODAY, 1);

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

  it("filters by this week, and by having no date", () => {
    // It starts on Monday, the 21st.
    expect(matches("due=week", "2026-12-20")).toBe(false);
    expect(matches("due=week", "2026-12-21")).toBe(true);
    expect(matches("due=week", "2026-12-27")).toBe(true);
    expect(matches("due=week", "2026-12-28")).toBe(false);
    expect(matches("due=week", null)).toBe(false);
    expect(matches("due=none", null)).toBe(true);
    expect(matches("due=none", TODAY)).toBe(false);
    expect(matches("due=none,week", TODAY)).toBe(true);
    expect(matches("due=none", null, null, new Date())).toBe(false);
  });

  it("filters by what waits for something that is not done", () => {
    const waiting = (before: boolean[], completedAt: Date | null = null) =>
      matches("is=waiting", null, null, completedAt, 0, null, before);
    expect(waiting([true, false])).toBe(true);
    expect(waiting([true])).toBe(false);
    expect(waiting([])).toBe(false);
    expect(waiting([false], new Date())).toBe(false);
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
