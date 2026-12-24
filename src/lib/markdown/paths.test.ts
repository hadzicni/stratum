import { describe, expect, it } from "vitest";

import {
  createNames,
  getRelativeLink,
  resolveLink,
  toAttachment,
  toFileName,
} from "./paths";

describe("toFileName", () => {
  it("leaves out what a file system does not take", () => {
    expect(toFileName('Why? A/B: "test" <1>')).toBe("Why A B test 1");
    expect(toFileName("../../etc/passwd")).toBe("etc passwd");
    expect(toFileName("Café 🏔️")).toBe("Café 🏔️");
    expect(toFileName("...")).toBe("Untitled");
    // The folder for what is inside would have the name of another file.
    expect(toFileName("README.md.")).toBe("README");
    expect(toFileName("x".repeat(200))).toHaveLength(80);
  });
});

describe("createNames", () => {
  it("numbers what is there already, in each folder", () => {
    const getName = createNames();
    expect(getName("a/", "Notes")).toBe("a/Notes");
    expect(getName("a/", "notes")).toBe("a/notes 2");
    expect(getName("a/", "Notes")).toBe("a/Notes 3");
    expect(getName("b/", "Notes")).toBe("b/Notes");
  });
});

describe("links between files", () => {
  it.each([
    ["pages/Trip.md", "pages/Trip/Budget 1.md", "Trip/Budget%201.md"],
    ["pages/Trip/Budget.md", "pages/Trip.md", "../Trip.md"],
    ["pages/A/B/C.md", "pages/D/E.md", "../../D/E.md"],
    ["a.md", "100% (new).md", "100%25%20(new).md"],
  ])("lead from %s to %s and back", (from, to, link) => {
    expect(getRelativeLink(from, to)).toBe(link);
    expect(resolveLink(from, link)).toBe(to);
  });

  it("ignores other addresses", () => {
    for (const link of ["https://a.b/c.md", "/a.md", "#top", "%E0%A4%A.md"]) {
      expect(resolveLink("a.md", link)).toBeNull();
    }
  });
});

describe("toAttachment", () => {
  it("has a plain name for old browsers", () => {
    expect(toAttachment('Café "1".md')).toBe(
      "attachment; filename=\"Caf_ _1_.md\"; filename*=UTF-8''Caf%C3%A9%20%221%22.md",
    );
  });
});
