import { describe, expect, it } from "vitest";

import { DENSITY_SCRIPT, getStartHref, parseSettings } from "@/lib/settings";

describe("parseSettings", () => {
  it("keeps what is known", () => {
    expect(parseSettings({ density: "compact", start: "week" })).toEqual({
      density: "compact",
      start: "week",
    });
  });

  it.each([undefined, null, "", "huge", 3, ["compact"], {}])(
    "falls back for %j",
    (value) => {
      expect(parseSettings({ density: value, start: value })).toEqual({
        density: "comfortable",
        start: "board",
      });
    },
  );
});

describe("getStartHref", () => {
  it("only leads to a view of the app", () => {
    expect(getStartHref("week")).toBe("/week");
    expect(getStartHref("month")).toBe("/month");
    expect(getStartHref(undefined)).toBe("/board");
    expect(getStartHref("/evil.example")).toBe("/board");
  });
});

describe("DENSITY_SCRIPT", () => {
  const run = (cookie: string) => {
    const document = {
      cookie,
      documentElement: { dataset: {} as { density?: string } },
    };
    new Function("document", DENSITY_SCRIPT)(document);
    return document.documentElement.dataset.density;
  };

  it("sets the density before the first paint", () => {
    expect(run("density=compact")).toBe("compact");
    expect(run("time-zone=UTC; density=compact; start=week")).toBe("compact");
  });

  it("leaves everything else as it is", () => {
    expect(run("")).toBeUndefined();
    expect(run("density=comfortable")).toBeUndefined();
    expect(run("other-density=compact")).toBeUndefined();
    expect(run("density=compacted")).toBeUndefined();
  });
});
