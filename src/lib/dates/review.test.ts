import { describe, expect, it } from "vitest";

import {
  getNextWeek,
  getRestDate,
  getReviewHref,
  getReviewWeek,
  groupReview,
} from "./review";
import { getWeek } from "./week";

// A Thursday.
const TODAY = "2026-12-24";
const thisWeek = getWeek(TODAY, 1);
const lastWeek = getWeek("2026-12-17", 1);

describe("getReviewWeek", () => {
  it("never looks back on a week that has not started", () => {
    expect(getReviewWeek("2026-12-17", TODAY, 1)).toEqual(lastWeek);
    expect(getReviewWeek("2026-12-27", TODAY, 1)).toEqual(thisWeek);
    expect(getReviewWeek("2026-12-28", TODAY, 1)).toEqual(thisWeek);
    expect(getReviewWeek("nonsense", TODAY, 1)).toEqual(thisWeek);
  });

  it("has an address for each week", () => {
    expect(getReviewHref(thisWeek, TODAY)).toBe("/week/review");
    expect(getReviewHref(lastWeek, TODAY)).toBe("/week/review?day=2026-12-14");
  });
});

describe("getRestDate and getNextWeek", () => {
  it("goes on with the next week", () => {
    expect(getRestDate(thisWeek, TODAY)).toBe("2026-12-28");
    expect(getNextWeek(thisWeek, TODAY)).toEqual(getWeek("2026-12-28", 1));
  });

  it("moves what is left of an earlier week to today", () => {
    expect(getRestDate(lastWeek, TODAY)).toBe(TODAY);
    expect(getNextWeek(lastWeek, TODAY)).toEqual(thisWeek);
    expect(getNextWeek(getWeek("2026-12-01", 1), TODAY)).toEqual([]);
  });
});

describe("groupReview", () => {
  it("splits tasks into done, left over and next", () => {
    const task = (dueDate: string | null) => ({ dueDate });
    const { done, rest, next } = groupReview(
      {
        open: [
          task("2026-12-01"),
          task("2026-12-27"),
          task("2026-12-28"),
          task("2027-01-04"),
          task(null),
        ],
        done: [{ completedOn: "2026-12-22" }, { completedOn: "2026-12-22" }],
      },
      thisWeek,
      TODAY,
    );
    expect(done.map(({ tasks }) => tasks.length)).toEqual([
      0, 2, 0, 0, 0, 0, 0,
    ]);
    expect(rest).toEqual([task("2026-12-01"), task("2026-12-27")]);
    expect(next).toEqual([{ date: "2026-12-28", tasks: [task("2026-12-28")] }]);
  });
});
