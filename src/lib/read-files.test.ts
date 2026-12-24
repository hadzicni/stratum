import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { readFiles } from "./read-files";

const zip = (texts: Record<string, string>) =>
  new File(
    [
      zipSync(
        Object.fromEntries(
          Object.entries(texts).map(([path, text]) => [path, strToU8(text)]),
        ),
      ),
    ],
    "notes.zip",
  );

describe("readFiles", () => {
  it("reads texts, also in archives, and nothing else", async () => {
    expect(
      await readFiles([
        new File(["# A 🏔️"], "a.md"),
        new File(["x"], "photo.png"),
        zip({
          "Café/b.md": "B",
          "c.jpg": "x",
          ".hidden/d.md": "x",
          "__MACOSX/b.md": "x",
        }),
      ]),
    ).toEqual([
      { path: "a.md", text: "# A 🏔️" },
      { path: "Café/b.md", text: "B" },
    ]);
  });

  it("reads names as macOS writes them, and archives in an archive", async () => {
    // The name as UTF-8, without the mark that says so.
    const bytes = zipSync({ "Kaese.md": strToU8("K") });
    const name = strToU8("Käse.md");
    for (const start of [30, bytes.length - 22 - 8]) {
      bytes.set(name, start);
    }
    expect(
      await readFiles([
        new File([bytes], "mac.zip"),
        new File(
          [zipSync({ "Part 1.zip": zipSync({ "Größe.md": strToU8("G") }) })],
          "all.zip",
        ),
      ]),
    ).toEqual([
      { path: "Käse.md", text: "K" },
      { path: "Größe.md", text: "G" },
    ]);
  });

  it("says why nothing was read", async () => {
    expect(await readFiles([new File([""], "a.png")])).toEqual({
      error: "There is no Markdown in these files.",
    });
    expect(await readFiles([new File(["no archive"], "a.zip")])).toEqual({
      error: '"a.zip" could not be read.',
    });
  });

  it("stops before it gets too much", async () => {
    const error = expect.stringMatching(/^This is too much/);
    const text = "x".repeat(3_000_000);
    expect(
      await readFiles([new File([text], "a.md"), new File([text], "b.md")]),
    ).toEqual({ error });
    expect(await readFiles([zip({ "a.md": text, "b.md": text })])).toEqual({
      error,
    });
    // Small as an archive, but not when it is unpacked.
    expect(
      await readFiles([zip({ "a.md": "x".repeat(21_000_000), "b.md": "" })]),
    ).toEqual({ error });
  });
});
