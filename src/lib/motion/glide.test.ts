import { describe, expect, it } from "vitest";

import {
  getInset,
  getLayer,
  getLead,
  getOffset,
  needsCopy,
  type Box,
} from "./glide";

const box = (left: number, top: number, width = 100, height = 40): Box => ({
  left,
  top,
  width,
  height,
});

describe("getOffset", () => {
  it("leads from the new place back to the old one", () => {
    expect(getOffset(box(10, 20), box(200, 5))).toEqual({
      x: -190,
      y: 15,
      scale: 1,
    });
  });

  it("keeps the size of what is only a little wider", () => {
    expect(getOffset(box(0, 0, 110), box(0, 0, 100)).scale).toBe(1);
  });

  it("grows from what was much smaller", () => {
    expect(getOffset(box(0, 0, 10), box(0, 0, 20)).scale).toBe(0.5);
  });

  it("does not divide by an empty width", () => {
    expect(getOffset(box(0, 0, 10), box(0, 0, 0)).scale).toBe(1);
  });
});

describe("getInset", () => {
  const frame = box(0, 100, 300, 200);

  it("cuts nothing off what lies inside", () => {
    expect(getInset(box(10, 120), frame)).toBe("inset(0px 0px 0px 0px)");
  });

  it("cuts off what scrolled out of the frame", () => {
    expect(getInset(box(10, 90), frame)).toBe("inset(10px 0px 0px 0px)");
    expect(getInset(box(250, 280), frame)).toBe("inset(0px 50px 20px 0px)");
  });

  it("returns null for what is out of sight", () => {
    expect(getInset(box(10, 20), frame)).toBeNull();
    expect(getInset(box(400, 120), frame)).toBeNull();
  });
});

describe("getLead", () => {
  const slide = (y: number, x = 0) => ({ x, y });

  it("is the one that moves furthest", () => {
    const moved = slide(-180);
    expect(getLead([slide(60), moved, slide(60)])).toBe(moved);
  });

  it("is the one that goes up when two change places", () => {
    const up = slide(60);
    expect(getLead([slide(-60), up])).toBe(up);
    expect(getLead([up, slide(-60)])).toBe(up);
  });

  it("is missing when nothing moves", () => {
    expect(getLead([])).toBeUndefined();
  });
});

describe("getLayer", () => {
  it("puts what was moved over the others", () => {
    expect(getLayer(false, true)).toEqual({ zIndex: 2 });
    expect(getLayer(false, false)).toEqual({ zIndex: 1 });
  });

  it("leaves what lies behind text there", () => {
    expect(getLayer(true, true)).toEqual({});
  });
});

describe("needsCopy", () => {
  const spot = { clip: null, behind: false };

  it("takes a copy for another size or list", () => {
    expect(needsCopy(spot, spot, 1)).toBe(false);
    expect(needsCopy(spot, spot, 0.5)).toBe(true);
    expect(needsCopy(spot, { ...spot, clip: {} as Element }, 1)).toBe(true);
  });

  it("never lays a copy of what is behind text over it", () => {
    expect(needsCopy(spot, { ...spot, behind: true }, 0.5)).toBe(false);
  });
});
