import { describe, expect, it } from "vitest";

import {
  addDays,
  applyMoves,
  getDayHref,
  getNextMonday,
  getOpenDay,
  getShownWeek,
  getWeek,
  getWeekday,
  getWeekdays,
  getWeekNumber,
  getWeekTitle,
  groupByDay,
} from "./week";

// A Thursday.
const TODAY = "2026-12-24";
const week = getWeek(TODAY, 1);

describe("addDays", () => {
  it("crosses months, years and days on which clocks change", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
  });
});

describe("getWeek", () => {
  it("starts on Monday and contains the date", () => {
    expect(week).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(week.map(getWeekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(getWeek("2026-12-27", 1)).toEqual(week);
    expect(getWeek("2026-12-28", 1)[0]).toBe("2026-12-28");
  });
});

describe("getWeek with another first day", () => {
  it("starts on Sunday or Saturday", () => {
    expect(getWeek(TODAY, 0)[0]).toBe("2026-12-20");
    expect(getWeek("2026-12-27", 0)[0]).toBe("2026-12-27");
    expect(getWeek(TODAY, 6)[0]).toBe("2026-12-19");
    expect(getWeek(TODAY, 6).map(getWeekday)).toEqual(getWeekdays(6));
  });
});

describe("getWeekNumber", () => {
  it.each([
    ["2026-01-01", 1],
    ["2026-12-24", 52],
    ["2026-12-31", 53],
    ["2027-01-03", 53],
    ["2027-01-04", 1],
    ["2024-12-30", 1],
  ])("numbers the week of %s", (date, number) => {
    expect(getWeekNumber(getWeek(date, 1))).toBe(number);
  });

  it("counts on in weeks that start on another day", () => {
    expect(getWeekNumber(getWeek("2027-01-03", 0))).toBe(1);
    expect(getWeekNumber(getWeek("2027-01-02", 0))).toBe(53);
  });
});

describe("getShownWeek", () => {
  it("shows the week of the day in the address", () => {
    expect(getShownWeek("2027-01-01", TODAY, 1)[0]).toBe("2026-12-28");
  });

  it.each([
    undefined,
    "",
    "tomorrow",
    "2026-02-30",
    ["2027-01-01", "2027-01-08"],
    // Weeks that reach beyond the dates a task can have.
    "2000-01-01",
    "9999-12-31",
  ])("shows this week for %j", (day) => {
    expect(getShownWeek(day, TODAY, 1)).toEqual(week);
  });
});

describe("getNextMonday", () => {
  it.each([
    ["2026-12-25", "2026-12-28"],
    ["2026-12-26", "2026-12-28"],
    // Tomorrow has a name of its own.
    ["2026-12-27", "2027-01-04"],
    ["2026-12-28", "2027-01-04"],
  ])("comes after %s and the day after it", (today, monday) => {
    expect(getNextMonday(today)).toBe(monday);
  });
});

describe("getOpenDay", () => {
  it("prefers the day asked for, then today, then the first", () => {
    const nextWeek = getWeek("2026-12-31", 1);
    expect(getOpenDay(week, "2026-12-26", TODAY)).toBe("2026-12-26");
    expect(getOpenDay(week, null, TODAY)).toBe(TODAY);
    expect(getOpenDay(week, "2027-01-01", TODAY)).toBe(TODAY);
    expect(getOpenDay(nextWeek, null, TODAY)).toBe("2026-12-28");
  });
});

describe("getDayHref", () => {
  it("needs no date for today", () => {
    expect(getDayHref(TODAY, TODAY)).toBe("/week");
    expect(getDayHref("2026-12-25", TODAY)).toBe("/week?day=2026-12-25");
  });
});

describe("getWeekTitle", () => {
  it.each([
    [TODAY, "This week"],
    ["2026-12-31", "Next week"],
    ["2026-12-17", "Last week"],
    ["2026-12-01", "30 Nov – 6 Dec"],
    ["2026-12-10", "7 – 13 Dec"],
    ["2027-01-06", "4 – 10 Jan 2027"],
    ["2026-01-01", "29 Dec 2025 – 4 Jan 2026"],
    ["2028-01-01", "27 Dec 2027 – 2 Jan 2028"],
  ])("names the week of %s", (date, title) => {
    expect(getWeekTitle(getWeek(date, 1), TODAY)).toBe(title);
  });
});

describe("applyMoves", () => {
  it("moves only the given tasks and sorts them like the server", () => {
    const task = (
      id: string,
      dueDate: string,
      minute: number,
      dueTime: string | null = null,
      priority = 0,
    ) => ({
      id,
      dueDate,
      dueTime,
      priority,
      createdAt: new Date(2026, 11, 1, 0, minute),
    });
    const tasks = [
      task("a", "2026-12-21", 2),
      task("b", TODAY, 1),
      task("c", TODAY, 3),
      task("d", TODAY, 4, "14:30"),
      task("e", TODAY, 5, "09:00"),
      task("f", TODAY, 6, null, 3),
      task("g", TODAY, 7, "14:30", 1),
    ];
    expect(
      applyMoves(tasks, [{ id: "a", dueDate: TODAY }]).map(
        ({ id, dueDate }) => [id, dueDate],
      ),
    ).toEqual([
      ["e", TODAY],
      ["g", TODAY],
      ["d", TODAY],
      ["f", TODAY],
      ["b", TODAY],
      ["a", TODAY],
      ["c", TODAY],
    ]);
    const undated = applyMoves(tasks, [{ id: "b", dueDate: null }]);
    expect(undated.find(({ id }) => id === "b")?.dueDate).toBeNull();
  });
});

describe("groupByDay", () => {
  const task = (dueDate: string | null, completedOn: string | null = null) => ({
    dueDate,
    completedOn,
  });
  const old = task("2026-12-18");
  const monday = task("2026-12-21");
  const due = task(TODAY);
  const later = task("2026-12-26");
  const doneEarly = task("2026-12-26", TODAY);
  const tasks = [old, monday, due, later, doneEarly];

  it("moves what is left over from earlier weeks to today", () => {
    const days = groupByDay(tasks, week, TODAY);
    expect(days.map(({ date }) => date)).toEqual(week);
    expect(days[0]).toMatchObject({ overdue: [], open: [monday], done: [] });
    expect(days[3]).toMatchObject({
      overdue: [old],
      open: [due],
      done: [doneEarly],
    });
    expect(days[5]).toMatchObject({ overdue: [], open: [later], done: [] });
  });

  it("leaves out open tasks without a date", () => {
    for (const day of groupByDay([task(null)], week, TODAY)) {
      expect(day).toMatchObject({ overdue: [], open: [], done: [] });
    }
  });

  it("keeps them on their day in an earlier week", () => {
    const days = groupByDay([old], getWeek("2026-12-18", 1), TODAY);
    expect(days[4]).toMatchObject({ overdue: [], open: [old] });
  });
});
