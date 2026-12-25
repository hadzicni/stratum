import { describe, expect, it } from "vitest";

import {
  SETTINGS_SCRIPT,
  getStartHref,
  parseSettings,
  parseSidebar,
} from "@/lib/settings";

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

describe("parseSidebar", () => {
  it("is open for anything unknown", () => {
    expect(parseSidebar("collapsed")).toBe("collapsed");
    expect(parseSidebar("open")).toBe("open");
    expect(parseSidebar(undefined)).toBe("open");
    expect(parseSidebar({ width: 3 })).toBe("open");
  });
});

describe("getStartHref", () => {
  it("only leads to a view of the app", () => {
    expect(getStartHref("week")).toBe("/week");
    expect(getStartHref("month")).toBe("/month");
    expect(getStartHref(undefined)).toBe("/board");
    expect(getStartHref("/evil.example")).toBe("/board");
  });
});

describe("SETTINGS_SCRIPT", () => {
  const run = (cookie: string) => {
    const document = {
      cookie,
      documentElement: {
        dataset: {} as { density?: string; sidebar?: string },
      },
    };
    new Function("document", SETTINGS_SCRIPT)(document);
    return document.documentElement.dataset;
  };

  it("sets the density before the first paint", () => {
    expect(run("density=compact")).toEqual({ density: "compact" });
    expect(run("time-zone=UTC; density=compact; start=week")).toEqual({
      density: "compact",
    });
  });

  it("collapses the sidebar before the first paint", () => {
    expect(run("sidebar=collapsed")).toEqual({ sidebar: "collapsed" });
    expect(run("density=compact; sidebar=collapsed")).toEqual({
      density: "compact",
      sidebar: "collapsed",
    });
  });

  it("leaves everything else as it is", () => {
    expect(run("")).toEqual({});
    expect(run("density=comfortable")).toEqual({});
    expect(run("other-density=compact")).toEqual({});
    expect(run("density=compacted")).toEqual({});
    expect(run("sidebar=open")).toEqual({});
  });
});
