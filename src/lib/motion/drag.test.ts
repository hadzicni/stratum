import { describe, expect, it } from "vitest";

import { getDropIndex, getScrollStep } from "./drag";

describe("getDropIndex", () => {
  const heights = [60, 100, 60];

  it("is before the first item whose middle lies below", () => {
    expect(getDropIndex(heights, 8, -50)).toBe(0);
    expect(getDropIndex(heights, 8, 29)).toBe(0);
    expect(getDropIndex(heights, 8, 31)).toBe(1);
    expect(getDropIndex(heights, 8, 117)).toBe(1);
    expect(getDropIndex(heights, 8, 119)).toBe(2);
  });

  it("is the end below all of them", () => {
    expect(getDropIndex(heights, 8, 500)).toBe(3);
    expect(getDropIndex([], 8, 20)).toBe(0);
  });
});

describe("getScrollStep", () => {
  it("rests in the middle", () => {
    expect(getScrollStep(300, 0, 600)).toBe(0);
    expect(getScrollStep(60, 0, 600)).toBe(0);
  });

  it("gets faster towards an edge, and not faster behind it", () => {
    const near = getScrollStep(570, 0, 600);
    const atEdge = getScrollStep(600, 0, 600);
    expect(near).toBeGreaterThan(0);
    expect(atEdge).toBeGreaterThan(near);
    expect(getScrollStep(900, 0, 600)).toBe(atEdge);
    expect(getScrollStep(0, 0, 600)).toBe(-atEdge);
  });
});
