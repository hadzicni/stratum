import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  getNotice,
  isNewer,
  parseChangelog,
  summarize,
  type ReleaseSection,
} from "@/lib/release";
import { version } from "@/lib/repository";

const CHANGELOG = `# Changelog

## [0.8.0](https://github.com/a/b/compare/v0.7.0...v0.8.0) (2026-12-28)


### Features

* add a month view ([#62](https://github.com/a/b/issues/62)) ([73b66bd](https://github.com/a/b/commit/73b66bd))
* **board:** set the list (or none) with # ([28ff7c8](https://github.com/a/b/commit/28ff7c8))


### Bug Fixes

* keep the order ([#63](https://github.com/a/b/issues/63)) ([2abdbcc](https://github.com/a/b/commit/2abdbcc)), closes [#1](https://github.com/a/b/issues/1)

## 0.1.0 (2026-12-23)


### Features

* add pages ([1111111](https://github.com/a/b/commit/1111111))
`;

const NEW: ReleaseSection = {
  title: "New",
  changes: ["Add a month view", "Set the list (or none) with #"],
};
const FIXED: ReleaseSection = { title: "Fixed", changes: ["Keep the order"] };

describe("parseChangelog", () => {
  it("returns what each version changed, without links and scopes", () => {
    expect(parseChangelog(CHANGELOG)).toEqual([
      { version: "0.8.0", date: "2026-12-28", sections: [NEW, FIXED] },
      // The first one has no link.
      {
        version: "0.1.0",
        date: "2026-12-23",
        sections: [{ title: "New", changes: ["Add pages"] }],
      },
    ]);
  });

  it("understands the real changelog", () => {
    const releases = parseChangelog(readFileSync("CHANGELOG.md", "utf8"));
    expect(releases[0].version).toBe(version);
    for (const { date, sections } of releases) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sections).not.toEqual([]);
    }
    expect(JSON.stringify(releases)).not.toContain("](");
  });
});

describe("isNewer", () => {
  it("compares the parts as numbers", () => {
    expect(isNewer("0.10.0", "0.9.3")).toBe(true);
    expect(isNewer("1.0.0", "0.9.3")).toBe(true);
    expect(isNewer("0.9.3", "0.10.0")).toBe(false);
    expect(isNewer("0.9.3", "0.9.3")).toBe(false);
  });
});

describe("summarize", () => {
  it("counts the changes of all sections", () => {
    expect(summarize({ version: "0.8.0", sections: [NEW, FIXED] })).toBe(
      "3 things have changed.",
    );
    expect(summarize({ version: "0.8.0", sections: [FIXED] })).toBe(
      "One thing has changed.",
    );
  });
});

describe("getNotice", () => {
  const same = { running: "0.8.0", latest: "0.8.0" };

  it("asks a tab with an older version to reload", () => {
    expect(getNotice({ ...same, latest: "0.9.0", seen: "0.8.0" })).toBe(
      "outdated",
    );
  });

  it("shows what is new once", () => {
    expect(getNotice({ ...same, seen: "0.7.0" })).toBe("new");
    expect(getNotice({ ...same, seen: "0.8.0" })).toBeUndefined();
  });

  it("shows it to users from before this was stored", () => {
    expect(getNotice({ ...same, seen: null })).toBe("new");
  });

  it("says nothing after going back to an older version", () => {
    expect(getNotice({ ...same, seen: "0.9.0" })).toBeUndefined();
  });
});
