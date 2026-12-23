import { describe, expect, it } from "vitest";

import { splitLinks } from "./links";

const link = (url: string) => ({ text: url, href: url });

describe("splitLinks", () => {
  it("returns text without links unchanged", () => {
    expect(splitLinks("a\nb")).toEqual([{ text: "a\nb" }]);
    expect(splitLinks("")).toEqual([]);
  });

  it("separates links from the text around them", () => {
    expect(
      splitLinks("See https://a.example/x?y=1, then http://b.example."),
    ).toEqual([
      { text: "See " },
      link("https://a.example/x?y=1"),
      { text: ", then " },
      link("http://b.example"),
      { text: "." },
    ]);
  });

  it("keeps closing brackets that belong to the address", () => {
    expect(splitLinks("(https://a.example/b)")[1]).toEqual(
      link("https://a.example/b"),
    );
    expect(splitLinks("https://a.example/b_(c)")).toEqual([
      link("https://a.example/b_(c)"),
    ]);
  });

  it("links only web addresses", () => {
    const text = "javascript:alert(1) ftp://a.example https://";
    expect(splitLinks(text)).toEqual([{ text }]);
  });
});
