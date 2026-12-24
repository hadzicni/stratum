import { describe, expect, it } from "vitest";

import { summarizeTasks } from "./task-summary";

const TODAY = "2026-12-24";
const task = (dueDate: string, state?: "done" | "deleted") => ({
  dueDate,
  completedAt: state === "done" ? new Date(0) : null,
  deletedAt: state === "deleted" ? new Date(0) : null,
});

describe("summarizeTasks", () => {
  it("counts what is left and finds the next day from today on", () => {
    const tasks = [
      task("2027-01-05"),
      task("2026-12-28"),
      task("2026-12-20"),
      task(TODAY, "done"),
      task(TODAY, "deleted"),
    ];
    expect(summarizeTasks(tasks, TODAY)).toEqual({
      total: 4,
      open: 3,
      overdue: 1,
      next: "2026-12-28",
    });
    expect(summarizeTasks([task(TODAY)], TODAY).next).toBe(TODAY);
  });

  it("has no next day when nothing or only overdue tasks are left", () => {
    expect(summarizeTasks([task(TODAY, "done")], TODAY)).toEqual({
      total: 1,
      open: 0,
      overdue: 0,
      next: undefined,
    });
    expect(summarizeTasks([task("2026-12-20")], TODAY).next).toBeUndefined();
  });
});
