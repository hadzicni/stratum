import { describe, expect, it } from "vitest";

import { pickDropPlace } from "./drag";

const place = (pos: number, top: number, left = 0) => ({
  pos,
  top,
  left,
  stays: false,
});

describe("pickDropPlace", () => {
  it("picks the closest place", () => {
    const places = [place(0, 0), place(5, 40), place(9, 80)];
    expect(pickDropPlace(places, 45, 0)?.pos).toBe(5);
    expect(pickDropPlace(places, 500, 0)?.pos).toBe(9);
    expect(pickDropPlace([], 0, 0)).toBeUndefined();
  });

  it("chooses the level by the horizontal position", () => {
    const places = [place(9, 80, 24), place(10, 82), place(8, 78, 48)];
    expect(pickDropPlace(places, 80, 0)?.pos).toBe(10);
    expect(pickDropPlace(places, 80, 24)?.pos).toBe(9);
    expect(pickDropPlace(places, 80, 100)?.pos).toBe(8);
    expect(pickDropPlace(places, 80, -50)?.pos).toBe(10);
  });

  it("only picks a place in the column below the pointer", () => {
    const column = (left: number) => ({
      left,
      right: left + 100,
      top: 20,
      bottom: 100,
    });
    const [first, second] = [column(0), column(132)];
    const places = [
      place(0, 10),
      { ...place(3, 60), column: first },
      { ...place(9, 90, 132), column: second },
      place(20, 110),
    ];
    expect(pickDropPlace(places, 62, 0, 200)?.pos).toBe(9);
    expect(pickDropPlace(places, 88, 132, 50)?.pos).toBe(3);
    expect(pickDropPlace(places, 102, 0, 200)?.pos).toBe(20);
    expect(pickDropPlace(places, 62, 0, 400)?.pos).toBe(20);
  });
});
