import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { FOLDING_GROUPS } from "@/hooks/use-folded-group";
import {
  SETTINGS_SCRIPT,
  getStartHref,
  parseSettings,
  parseSidebar,
  toDatePreferences,
} from "@/lib/settings";

describe("parseSettings", () => {
  it("keeps what is known", () => {
    const settings = {
      density: "compact",
      start: "year",
      firstDay: "saturday",
      clock: "12h",
    } as const;
    expect(parseSettings(settings)).toEqual(settings);
    expect(toDatePreferences(settings)).toEqual({ firstDay: 6, clock: "12h" });
  });

  it.each([undefined, null, "", "huge", 3, ["compact"], {}])(
    "falls back for %j",
    (value) => {
      expect(
        parseSettings({
          density: value,
          start: value,
          firstDay: value,
          clock: value,
        }),
      ).toEqual({
        density: "comfortable",
        start: "board",
        firstDay: "monday",
        clock: "24h",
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
  const start = (document: object, storage: object) =>
    new Function("document", "localStorage", "location", SETTINGS_SCRIPT)(
      document,
      storage,
      { pathname: "/login" },
    );
  const run = (cookie: string, folded: string | null = null) => {
    const document = {
      cookie,
      documentElement: {
        dataset: {} as { density?: string; sidebar?: string; folded?: string },
      },
    };
    start(document, {
      getItem: (key: string) => (key === "folded-groups" ? folded : null),
    });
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

  it("folds groups before the first paint, which each have a style", () => {
    expect(run("", "Pages,Completed projects")).toEqual({
      folded: ",Pages,Completed projects,",
    });
    expect(run("", "")).toEqual({});
    const styles = readFileSync("src/app/globals.css", "utf8");
    for (const group of FOLDING_GROUPS) {
      expect(styles.replace(/\s+/g, " ")).toContain(
        `:root[data-folded*=",${group},"] [data-group="${group}"]`,
      );
    }
  });

  it("goes on where the browser allows no storage", () => {
    const document = { cookie: "", documentElement: { dataset: {} } };
    const storage = {
      getItem() {
        throw new Error("Denied.");
      },
    };
    expect(() => start(document, storage)).not.toThrow();
  });

  it("leaves everything else as it is", () => {
    expect(run("")).toEqual({});
    expect(run("density=comfortable")).toEqual({});
    expect(run("other-density=compact")).toEqual({});
    expect(run("density=compacted")).toEqual({});
    expect(run("sidebar=open")).toEqual({});
  });
});
