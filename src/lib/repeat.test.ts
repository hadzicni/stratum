import { describe, expect, it } from "vitest";

import {
  EVERY_WORKDAY,
  getFirstDate,
  getRepeatLabel,
  getStartAfterMove,
  nextDueDate,
  parseRepeat,
  readRepeat,
  toRepeat,
  type Repeat,
} from "./repeat";

describe("toRepeat", () => {
  it.each([
    [{ unit: "weekly" }, "weekly"],
    [{ unit: "weekly", every: 2 }, "weekly:2"],
    [{ unit: "weekly", weekdays: [0, 4, 1, 4] }, "weekly:1:1,4,0"],
    // The date already says which one it is.
    [{ unit: "weekly", weekdays: [1] }, "weekly"],
    [{ unit: "daily", weekdays: [1, 2], lastDay: true }, "daily"],
    [{ unit: "monthly", every: 3, lastDay: true }, "monthly:3:last"],
  ] as const)("writes %j as %s", (rule, repeat) => {
    const weekdays = "weekdays" in rule ? [...rule.weekdays] : [];
    expect(toRepeat({ ...rule, weekdays })).toBe(repeat);
    expect(toRepeat(readRepeat(repeat))).toBe(repeat);
    expect(parseRepeat(repeat)).toBe(repeat);
  });
});

describe("parseRepeat", () => {
  it.each([
    null,
    1,
    "",
    "hourly",
    "weekly:0",
    "weekly:1",
    "weekly:100",
    "weekly:2:1",
    "weekly:1:4,1",
    "weekly:1:1,1",
    "weekly:1:1,7",
    "weekly:1:last",
    "monthly:1:1,2",
    "monthly:last",
    "daily:2\n",
    "weekly:2:",
  ])("refuses %j", (value) => {
    expect(parseRepeat(value)).toBeNull();
  });
});

describe("getRepeatLabel", () => {
  it.each([
    ["daily", "Every day"],
    ["daily:3", "Every 3 days"],
    ["weekly", "Every week"],
    [EVERY_WORKDAY, "Every weekday"],
    ["weekly:1:1,4", "Every Mon and Thu"],
    ["weekly:2:1,3,5", "Every 2 weeks on Mon, Wed and Fri"],
    ["monthly:1:last", "Every month on the last day"],
    ["monthly:2:last", "Every 2 months on the last day"],
  ] as const)("names %s", (repeat, label) => {
    expect(getRepeatLabel(repeat)).toBe(label);
  });
});

describe("getFirstDate", () => {
  it.each([
    [{ weekdays: [], lastDay: false }, "2026-12-24"],
    [{ weekdays: [4, 5], lastDay: false }, "2026-12-24"],
    [{ weekdays: [1, 3], lastDay: false }, "2026-12-28"],
    [{ weekdays: [], lastDay: true }, "2026-12-31"],
  ])("for %j is %s", (rule, date) => {
    expect(getFirstDate(rule, "2026-12-24")).toBe(date);
  });
});

describe("nextDueDate", () => {
  it.each([
    ["daily", "2026-12-24", "2026-12-24", "2026-12-25"],
    ["daily", "2026-12-01", "2026-12-24", "2026-12-25"],
    ["weekly", "2026-12-24", "2026-12-24", "2026-12-31"],
    // Done three days late: stays on the same weekday.
    ["weekly", "2026-12-21", "2026-12-24", "2026-12-28"],
    ["weekly", "2026-12-07", "2026-12-28", "2027-01-04"],
    ["monthly", "2026-12-24", "2026-12-24", "2027-01-24"],
    ["monthly", "2026-10-28", "2026-12-24", "2026-12-28"],
    ["monthly", "2026-10-05", "2026-12-24", "2027-01-05"],
    ["yearly", "2026-12-24", "2026-12-24", "2027-12-24"],
    ["yearly", "2024-02-29", "2024-02-29", "2025-02-28"],
    ["yearly", "2024-02-29", "2027-06-01", "2028-02-29"],
    ["daily:3", "2026-12-24", "2026-12-24", "2026-12-27"],
    ["daily:3", "2026-12-24", "2026-12-28", "2026-12-30"],
    ["weekly:2", "2026-12-24", "2026-12-24", "2027-01-07"],
    ["weekly:2", "2026-12-24", "2027-01-08", "2027-01-21"],
    // Friday, then Monday.
    [EVERY_WORKDAY, "2026-12-21", "2026-12-24", "2026-12-25"],
    [EVERY_WORKDAY, "2026-12-21", "2026-12-25", "2026-12-28"],
    // Thursday and Sunday of the same week, then Thursday of the week after next.
    ["weekly:2:4,0", "2026-12-24", "2026-12-24", "2026-12-27"],
    ["weekly:2:4,0", "2026-12-24", "2026-12-27", "2027-01-07"],
    // The task was given a date that is not one of its days.
    ["weekly:1:1,4", "2026-12-22", "2026-12-22", "2026-12-24"],
    ["monthly:3", "2026-11-30", "2026-11-30", "2027-02-28"],
    ["monthly:3", "2026-11-30", "2027-02-28", "2027-05-30"],
    ["monthly:1:last", "2027-02-28", "2027-02-28", "2027-03-31"],
    ["monthly:2:last", "2026-12-31", "2026-12-31", "2027-02-28"],
    ["yearly:2", "2024-02-29", "2024-02-29", "2026-02-28"],
  ] as const)("%s from %s after %s is %s", (repeat, start, after, expected) => {
    expect(nextDueDate(repeat, start, after)).toBe(expected);
  });

  it("returns to the 31st after a shorter month", () => {
    const start = "2027-01-31";
    const february = nextDueDate("monthly", start, start);
    expect(february).toBe("2027-02-28");
    expect(nextDueDate("monthly", start, february)).toBe("2027-03-31");
  });
});

describe("getStartAfterMove", () => {
  const nextAfterMove = (
    repeat: Repeat,
    start: string,
    from: string,
    to: string,
  ) => nextDueDate(repeat, getStartAfterMove(repeat, start, from, to), to);

  it("keeps the series when a task moves to a later date", () => {
    expect(
      nextAfterMove("weekly", "2026-12-21", "2026-12-28", "2026-12-30"),
    ).toBe("2027-01-04");
  });

  it("does not repeat a task on its old date when it was done early", () => {
    expect(
      nextAfterMove("weekly", "2026-12-21", "2026-12-28", "2026-12-26"),
    ).toBe("2027-01-04");
    // Also if it was moved to a later date before.
    expect(
      nextAfterMove("weekly", "2026-12-21", "2026-12-30", "2026-12-26"),
    ).toBe("2027-01-04");
    expect(
      nextAfterMove("monthly", "2026-10-05", "2027-01-05", "2027-01-02"),
    ).toBe("2027-02-05");
  });

  it("keeps the weekdays and the weeks in between", () => {
    // From Thursday to the day after, and to the day before.
    expect(
      nextAfterMove("weekly:2:1,4", "2026-12-21", "2026-12-24", "2026-12-25"),
    ).toBe("2027-01-04");
    expect(
      nextAfterMove("weekly:2:1,4", "2026-12-21", "2026-12-24", "2026-12-23"),
    ).toBe("2027-01-04");
    expect(
      nextAfterMove("monthly:1:last", "2027-01-31", "2027-02-28", "2027-02-26"),
    ).toBe("2027-03-31");
  });

  it("keeps the 31st when moving a task in a shorter month", () => {
    expect(
      getStartAfterMove("monthly", "2027-01-31", "2027-02-28", "2027-02-26"),
    ).toBe("2027-01-31");
  });
});
