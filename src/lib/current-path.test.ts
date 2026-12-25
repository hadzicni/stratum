import { describe, expect, it } from "vitest";

import { getCurrentPath, goOn } from "@/lib/current-path";

describe("getCurrentPath", () => {
  it("is the path while the user goes nowhere", () => {
    expect(getCurrentPath("/board", null)).toBe("/board");
  });

  it("is where the user goes before the path has changed", () => {
    const on = goOn(null, "/board", "/week");
    expect(getCurrentPath("/board", on)).toBe("/week");
    expect(getCurrentPath("/week", on)).toBe("/week");
  });

  it("is the path if it led somewhere else", () => {
    const on = goOn(null, "/board", "/pages/1");
    expect(getCurrentPath("/projects/1", on)).toBe("/projects/1");
  });

  it("does not go back to a view that only shows on the way", () => {
    let on = goOn(null, "/board", "/week");
    on = goOn(on, "/board", "/projects");
    on = goOn(on, "/week", "/board");
    for (const path of ["/board", "/week", "/projects"]) {
      expect(getCurrentPath(path, on)).toBe("/board");
    }
  });
});

describe("goOn", () => {
  it("starts again once the user has arrived", () => {
    const on = goOn(null, "/board", "/week");
    expect(goOn(on, "/week", "/month")).toEqual({
      from: ["/week"],
      to: "/month",
    });
  });
});
