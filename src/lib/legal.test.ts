import { expect, it } from "vitest";

import { hasOpenPoints, isLegalKind, LEGAL_KINDS } from "./legal";
import { LEGAL_DRAFTS } from "./legal-drafts";
import { legalFromMarkdown, legalToMarkdown } from "./legal-markdown";

it("only knows its own texts", () => {
  expect(isLegalKind("privacy")).toBe(true);
  for (const value of ["toString", "", null, ["privacy"]]) {
    expect(isLegalKind(value)).toBe(false);
  }
});

it("does not take a draft for finished", () => {
  for (const kind of LEGAL_KINDS) {
    expect(hasOpenPoints(LEGAL_DRAFTS[kind])).toBe(true);
    expect(legalFromMarkdown(kind, LEGAL_DRAFTS[kind])).not.toBeNull();
  }
  expect(hasOpenPoints("Your todo list stays yours.")).toBe(false);
});

it("stays the same when it is published again", () => {
  for (const kind of LEGAL_KINDS) {
    const content = legalFromMarkdown(kind, LEGAL_DRAFTS[kind])!;
    const text = legalToMarkdown(kind, content);
    expect(text).toMatch(/^## /);
    expect(legalFromMarkdown(kind, text)).toEqual(content);
  }
  expect(legalFromMarkdown("terms", " \n")).toBeNull();
});
