import { describe, expect, it } from "vitest";

import { readPreview } from "./link-preview";

describe("readPreview", () => {
  it("prefers what a site says for links to it", () => {
    expect(
      readPreview(`<head><title>Fjords | Example</title>
        <meta name="description" content="For search engines">
        <meta content='Fjords &amp; "more"' property='og:title' />
        <META PROPERTY=og:description CONTENT="  All about
          them ">`),
    ).toEqual({ title: 'Fjords & "more"', description: "All about them" });
  });

  it("falls back to the title and the description", () => {
    expect(
      readPreview(
        `<title data-x="1">A &#8211; B&#x27;s &uuml;ber &unknown; &#0;</title><meta name=description content="Short">`,
      ),
    ).toEqual({
      title: "A – B's über &unknown; &#0;",
      description: "Short",
    });
  });

  it("is empty without any of it", () => {
    expect(readPreview("<p>Hello")).toEqual({ title: "", description: "" });
    expect(readPreview('<meta property="og:title" content="">')).toEqual({
      title: "",
      description: "",
    });
  });

  it("is fast with a page that is made to be slow", () => {
    const start = performance.now();
    for (const part of ["<meta ", "<title ", "<meta a=", "&#"]) {
      readPreview(part.repeat(150_000));
    }
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("only keeps the start of a long text", () => {
    const { title } = readPreview(`<title>${"a".repeat(5000)}</title>`);
    expect(title).toHaveLength(500);
  });
});
