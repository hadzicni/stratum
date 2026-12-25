import { describe, expect, it } from "vitest";

import { getTaskHref } from "./found-task";

describe("getTaskHref", () => {
  const today = "2026-12-24";
  const task = { dueDate: today, completedAt: null, page: null };

  it.each([
    ["/week", task],
    ["/week?day=2026-12-01", { ...task, dueDate: "2026-12-01" }],
    ["/week?day=2026-12-25", { ...task, dueDate: "2026-12-25" }],
    ["/board", { ...task, dueDate: null }],
    ["/completed", { ...task, completedAt: "2026-12-24T10:00:00Z" }],
    ["/pages/1", { ...task, dueDate: "2026-12-25", page: { id: "1" } }],
  ])("leads to %s", (href, task) => {
    expect(getTaskHref(task, today)).toBe(href);
  });
});
