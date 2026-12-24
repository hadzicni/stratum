import { describe, expect, it } from "vitest";

import { isSafeLink, parseLink } from "./links";

describe("isSafeLink", () => {
  it.each([
    "https://example.com",
    "http://localhost:3000/a?b=c#d",
    "mailto:anna@example.com",
    "tel:+41441234567",
  ])("accepts %s", (href) => {
    expect(isSafeLink(href)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "java\nscript:alert(1)",
    " https://example.com",
    "data:text/html,hi",
    "vbscript:x",
    "file:///etc/passwd",
    "blob:https://example.com/1",
    "//example.com",
    "/account",
    "example.com",
    "https:example.com",
    "https://",
    `https://example.com/${"a".repeat(2000)}`,
    "",
    null,
    { toString: () => "https://example.com" },
  ])("rejects %s", (href) => {
    expect(isSafeLink(href)).toBe(false);
  });
});

describe("parseLink", () => {
  it.each([
    ["https://example.com", "https://example.com"],
    [" example.com/a ", "https://example.com/a"],
    ["example.com:8080", "https://example.com:8080"],
    ["anna@example.com", "mailto:anna@example.com"],
  ])("turns %s into %s", (input, href) => {
    expect(parseLink(input)).toBe(href);
  });

  it.each(["javascript:alert(1)", "javascript:alert.a", "hello", "", "a b.c"])(
    "rejects %s",
    (input) => {
      expect(parseLink(input)).toBeNull();
    },
  );
});
