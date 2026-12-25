import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";

import { writeArchive } from "./archive-response";

it("writes an archive piece by piece", async () => {
  const bytes = new Uint8Array(3000).fill(7);
  let taken = 0;
  async function* getEntries() {
    for (const entry of [
      ["pages/Käse/", ""],
      ["pages/Käse/Brie.md", "# Brie 🧀"],
      ["files/a.jpg", bytes],
    ] as const) {
      taken += 1;
      yield [...entry] as [string, string | typeof bytes];
    }
  }
  const pieces: Uint8Array[] = [];
  const archive = writeArchive(getEntries());
  pieces.push((await archive.next()).value!);
  // The others are not read before there is a place for them.
  expect(taken).toBe(1);
  for await (const piece of archive) {
    pieces.push(piece);
  }

  const files = unzipSync(new Uint8Array(Buffer.concat(pieces)));
  expect(Object.keys(files)).toEqual([
    "pages/Käse/",
    "pages/Käse/Brie.md",
    "files/a.jpg",
  ]);
  expect(strFromU8(files["pages/Käse/Brie.md"])).toBe("# Brie 🧀");
  expect(files["files/a.jpg"]).toEqual(bytes);
});
