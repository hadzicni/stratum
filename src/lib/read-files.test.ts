import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { readFiles as readAll } from "./read-files";

/** Leaves out what the texts can link to. */
async function readFiles(files: File[]) {
  const result = await readAll(files);
  return "error" in result
    ? result
    : result.map(({ path, text }) => ({ path, text }));
}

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

  const getAttachments = async (...files: File[]) => {
    const result = await readAll(files);
    return "error" in result ? new Map() : result[0].attachments!;
  };

  it("offers the other files, and reads them only when asked", async () => {
    const attachments = await getAttachments(
      zip({ "Trip.md": "", "Trip/a.png": "A", ".hidden/b.png": "" }),
    );
    expect([...attachments.keys()]).toEqual(["Trip.md", "Trip/a.png"]);
    const { read, ...rest } = attachments.get("Trip/a.png")!;
    expect(rest).toEqual({ name: "a.png", size: 1 });
    expect(await (await read()).text()).toBe("A");

    const loose = await getAttachments(
      new File([""], "a.md"),
      new File(["B"], "b.png"),
    );
    expect(await (await loose.get("b.png")!.read()).text()).toBe("B");
  });

  it("shares the other files among archives in an archive", async () => {
    const attachments = await getAttachments(
      new File(
        [
          zipSync({
            "Part 1.zip": zipSync({ "a.md": strToU8("![](b.png)") }),
            "Part 2.zip": zipSync({ "b.png": strToU8("B") }),
          }),
        ],
        "all.zip",
      ),
    );
    expect(await (await attachments.get("b.png")!.read()).text()).toBe("B");
  });

  it("makes no pages of the files in an export", async () => {
    const getPaths = async (texts: Record<string, string>) => {
      const result = await readFiles([zip(texts)]);
      return "error" in result ? [] : result.map(({ path }) => path);
    };
    const large = "x".repeat(6_000_000);
    expect(
      await getPaths({
        "stratum/pages/files/Trip.md": "",
        "stratum/tasks.md": "",
        "stratum/files/notes.txt": large,
        "stratum/files/other.zip": "no archive",
      }),
    ).toEqual(["stratum/pages/files/Trip.md", "stratum/tasks.md"]);
    // A single page has them too, unlike a folder that is only called the same.
    const page = "[a (1).md](files/a%20\\(1\\).md)";
    expect(
      await getPaths({
        "Trip.md": page,
        "files/a (1).md": large,
        "files/b.md": "",
      }),
    ).toEqual(["Trip.md", "files/b.md"]);
    expect(
      await getPaths({ "a.md": "", "b.md": "", "files/c.md": "" }),
    ).toEqual(["a.md", "b.md", "files/c.md"]);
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
