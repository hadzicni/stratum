import { describe, expect, it } from "vitest";

import { getGrowth } from "@/lib/motion/grow";

const layout = {
  card: { left: 100, top: 300, width: 200, height: 60 },
  dialog: { left: 400, top: 100, width: 500, height: 300 },
  // The circles are 20 px from the corner of the card and 30 px from the dialog's.
  offset: { x: 120 - 430, y: 320 - 130 },
};

describe("getGrowth", () => {
  it("shows the dialog as it is at the end", () => {
    expect(getGrowth(layout, 1)).toEqual({
      surface: layout.dialog,
      move: { x: 0, y: 0 },
      inset: { top: 0, right: 0, bottom: 0, left: 0 },
    });
  });

  it("cuts the dialog off at the edges of the card at the start", () => {
    const { surface, move, inset } = getGrowth(layout, 0);
    expect(surface).toEqual(layout.card);

    const left = layout.dialog.left + move.x + inset.left;
    const top = layout.dialog.top + move.y + inset.top;
    expect({ left, top }).toEqual({ left: 100, top: 300 });
    expect(layout.dialog.width - inset.left - inset.right).toBe(200);
    expect(layout.dialog.height - inset.top - inset.bottom).toBe(60);
  });

  it("goes a part of the way", () => {
    const { surface, move } = getGrowth(layout, 0.5);
    expect(surface).toEqual({ left: 250, top: 200, width: 350, height: 180 });
    expect(move).toEqual({ x: -155, y: 95 });
  });
});
