import { expect, it } from "vitest";

import { getFiles, hasText } from "./transferred-files";

const transfer = (html: string, ...names: string[]) =>
  ({
    files: names.map((name) => new File(["x"], name)),
    getData: (type: string) => (type === "text/html" ? html : ""),
  }) as unknown as DataTransfer;

const getNames = (data: DataTransfer) => getFiles(data).map(({ name }) => name);

it("takes files that come alone or with the address of an image", () => {
  expect(getNames(transfer("", "a.pdf", "b.png"))).toEqual(["a.pdf", "b.png"]);
  expect(
    getNames(
      transfer(
        '<meta charset="utf-8"><!--StartFragment--><img src="https://example.com/a.png" alt="A">',
        "image.png",
      ),
    ),
  ).toEqual(["image.png"]);
});

it("prefers the text of an app that adds an image of it", () => {
  expect(
    getNames(
      transfer("<style>td { color: red }</style><td>42</td>", "image.png"),
    ),
  ).toEqual([]);
  expect(getNames(transfer("<p>Text</p>"))).toEqual([]);
  expect(hasText("<style>p { }</style><p>&nbsp;</p>")).toBe(false);
});
