import { describe, expect, it } from "vitest";

import { describeStillWaiting, describeWaiting } from "./waiting";

describe("describeWaiting", () => {
  it("names a single task and counts several", () => {
    expect(describeWaiting(["Order boxes"])).toBe(
      'still waits for "Order boxes"',
    );
    expect(describeWaiting(["a", "b"])).toBe("still waits for 2 others");
  });
});

describe("describeStillWaiting", () => {
  it("only says something if there is a reason", () => {
    expect(describeStillWaiting(0, 3)).toBeUndefined();
    expect(describeStillWaiting(1, 1)).toBe("It still waits for another task");
    expect(describeStillWaiting(1, 3)).toBe(
      "1 of them still waits for another task",
    );
    expect(describeStillWaiting(2, 3)).toBe(
      "2 of them still wait for another task",
    );
  });
});
