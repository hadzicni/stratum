import { describe, expect, it } from "vitest";

import { groupTasks } from "./task-groups";

const TODAY = "2026-12-24";
const task = (dueDate: string, done = false) => ({
  dueDate,
  completedAt: done ? new Date(0) : null,
});

describe("groupTasks", () => {
  it("orders the groups by urgency and keeps the order inside them", () => {
    const tasks = [
      task("2026-12-01"),
      task("2026-12-20"),
      task(TODAY),
      task("2027-01-05"),
      task("2026-12-01", true),
    ];
    expect(groupTasks(tasks, TODAY)).toEqual([
      { id: "overdue", title: "Overdue", tasks: tasks.slice(0, 2) },
      { id: "today", title: "Today", tasks: [tasks[2]] },
      { id: "later", title: "Later", tasks: [tasks[3]] },
      { id: "done", title: "Done today", tasks: [tasks[4]] },
    ]);
  });

  it("leaves out empty groups", () => {
    expect(groupTasks([], TODAY)).toEqual([]);
    expect(groupTasks([task(TODAY)], TODAY).map(({ id }) => id)).toEqual([
      "today",
    ]);
  });
});
