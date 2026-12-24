import { describe, expect, it } from "vitest";

import { getStartAfterMove, nextDueDate } from "./repeat";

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
    repeat: "daily" | "weekly" | "monthly",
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

  it("keeps the 31st when moving a task in a shorter month", () => {
    expect(
      getStartAfterMove("monthly", "2027-01-31", "2027-02-28", "2027-02-26"),
    ).toBe("2027-01-31");
  });
});
