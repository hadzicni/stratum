import { describe, expect, it } from "vitest";

import { countDone, insertLines, moveStep, splitLines } from "@/lib/steps";

const step = (id: string, title = id, done = false) => ({ id, title, done });
const steps = [step("a", "a", true), step("b", "bread and milk"), step("c")];

describe("countDone", () => {
  it("counts the steps that are done", () => {
    expect(countDone(steps)).toBe(1);
    expect(countDone([])).toBe(0);
  });
});

describe("moveStep", () => {
  const order = (id: string, beforeId: string | null) =>
    moveStep(steps, id, beforeId)
      .map(({ id }) => id)
      .join("");

  it("puts a step before another one, or at the end", () => {
    expect(order("c", "a")).toBe("cab");
    expect(order("a", "c")).toBe("bac");
    expect(order("a", null)).toBe("bca");
  });

  it("keeps the steps themselves", () => {
    expect(moveStep(steps, "a", null)[2]).toBe(steps[0]);
  });
});

describe("splitLines", () => {
  it("leaves out empty lines and the marks of a list", () => {
    expect(splitLines("- a\r\n\n  * b\n• c\n- [ ] d\n- [x] e\nf - g")).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
      "f - g",
    ]);
  });
});

describe("insertLines", () => {
  const insert = (start: number, end: number, lines: string[]) => {
    let next = 0;
    return insertLines(steps, "b", { start, end }, lines, () => `n${next++}`);
  };

  it("splits a step at the cursor", () => {
    expect(insert(5, 5, ["", ""])).toEqual([
      steps[0],
      step("b", "bread"),
      step("n0", " and milk"),
      steps[2],
    ]);
  });

  it("turns each further line into a step, in place of the selection", () => {
    expect(insert(0, 5, ["one", "two", "three"])).toEqual([
      steps[0],
      step("b", "one"),
      step("n0", "two"),
      step("n1", "three and milk"),
      steps[2],
    ]);
  });
});
